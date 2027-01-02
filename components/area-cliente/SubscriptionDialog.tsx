"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BadgeCheck,
  BarChart3,
  CalendarDays,
  CreditCard,
  Crown,
  Megaphone,
  RefreshCw,
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";

import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";
import PlanTermsNotice from "@/components/institucional/PlanTermsNotice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

import {
  canDowngradeToFeatured,
  canUpgradeToPremium,
  hasActiveRenewal
} from "@/lib/stripe/subscription-status";
import { getStorePlanNotice } from "@/lib/store/store-subscription";
import { formatFreeMonthEnd, isInFreeMonth } from "@/lib/free-month";
import type { SubscriptionBusiness } from "@/types/business";
import { cancelBusinessSubscription } from "@/lib/queries/cancelBusinessSubscription";
import {
  activateBusinessPremium,
  downgradeBusinessToFeatured,
  openPaymentMethodUpdate,
  reactivateBusinessSubscription,
  upgradeBusinessToPremium
} from "@/lib/helpers";
import {
  getBusinessPlanLabel,
  SOCIAL_POST_FEATURE,
  type PaidBusinessPlan
} from "@/lib/business-plan";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "../ui/alert-dialog";
import { TERRA } from "@/lib/terra";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  business: SubscriptionBusiness;
  variant?: "subscription" | "statistics";
};

function formatDate(date: string | null | undefined) {
  if (!date) {
    return "Não disponível";
  }

  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(date));
}

export default function SubscriptionDialog({
  open,
  onOpenChange,
  business,
  variant = "subscription"
}: Props) {
  const router = useRouter();

  const [isUpdating, setIsUpdating] = useState(false);
  const [activatingPlan, setActivatingPlan] =
    useState<PaidBusinessPlan | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [upgradeConfirmOpen, setUpgradeConfirmOpen] = useState(false);
  const [downgradeConfirmOpen, setDowngradeConfirmOpen] = useState(false);
  const inFreeMonth = isInFreeMonth(business);
  // Durante o mês grátis, a janela mostra a escolha do plano.
  const isPaid = business.plan !== "free" && !inFreeMonth;
  // Um plano atribuído pela Montra não tem subscrição para gerir.
  const hasSubscription = Boolean(business.stripe_subscription_id);
  // Um plano comprado na app gere-se no telemóvel, e não aqui.
  const storeNotice = getStorePlanNotice(business);
  const cancellationScheduled = business.cancel_at_period_end === true;

  async function handleCancelSubscription() {
    try {
      setIsUpdating(true);

      await cancelBusinessSubscription(business.id);

      toast.success(
        `A renovação foi cancelada. O plano ${getBusinessPlanLabel(business.plan)} permanecerá ativo até ao fim do período pago.`,
        {
          position: "top-center"
        }
      );

      onOpenChange(false);
      router.refresh();
    } catch (error) {
      console.error(error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível cancelar a subscrição.",
        {
          position: "top-center"
        }
      );
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleReactivateSubscription() {
    try {
      setIsUpdating(true);

      await reactivateBusinessSubscription(business.id);

      toast.success("A renovação automática foi reativada.", {
        position: "top-center"
      });

      onOpenChange(false);
      router.refresh();
    } catch (error) {
      console.error(error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível reativar a subscrição.",
        {
          position: "top-center"
        }
      );
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleActivatePlan(plan: PaidBusinessPlan) {
    try {
      setIsUpdating(true);
      setActivatingPlan(plan);

      await activateBusinessPremium(business.id, plan);
    } catch (error) {
      console.error(error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar a ativação do plano.",
        {
          position: "top-center"
        }
      );

      setIsUpdating(false);
      setActivatingPlan(null);
    }
  }

  async function handleUpgradePremium() {
    try {
      setIsUpdating(true);
      await upgradeBusinessToPremium(business.id);
      toast.success("Plano Premium ativado. Já pode criar campanhas.", { position: "top-center" });
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar para Premium.", { position: "top-center" });
    } finally {
      setIsUpdating(false);
      setUpgradeConfirmOpen(false);
    }
  }

  async function handleDowngradeFeatured() {
    try {
      setIsUpdating(true);
      await downgradeBusinessToFeatured(business.id);
      toast.success("O negócio passou para o plano Destaque.", {
        position: "top-center"
      });
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível passar para o plano Destaque.",
        { position: "top-center" }
      );
    } finally {
      setIsUpdating(false);
      setDowngradeConfirmOpen(false);
    }
  }

  async function handleUpdatePaymentMethod() {
    try {
      setIsUpdating(true);
      await openPaymentMethodUpdate(business.id);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir a página para trocar o pagamento.",
        { position: "top-center" }
      );
      setIsUpdating(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={`max-h-[calc(100dvh-2rem)] overflow-y-auto ${isPaid ? "sm:max-w-xl" : "sm:max-w-2xl"}`}
        >
          <DialogHeader>
            <DialogTitle>
              {isPaid
                ? `Subscrição de ${business.name}`
                : `Escolha um plano para ${business.name}`}
            </DialogTitle>

            <DialogDescription>
              {isPaid
                ? "Consulte e faça a gestão da subscrição associada a este negócio."
                : "Compare as opções e escolha as ferramentas certas para dar mais visibilidade ao seu negócio."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {!business.is_visible && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                Este é um negócio de teste oculto. A ativação de um plano pago não o
                tornará público.
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-primary/10 p-2">
                  <BadgeCheck className="h-5 w-5 text-primary" />
                </div>

                <div>
                  <p className="text-sm text-muted-foreground">Plano</p>

                  <p className="font-medium">
                    {getBusinessPlanLabel(business.plan)}
                  </p>
                </div>
              </div>

              <BusinessPlanBadge plan={business.plan} showFree />
            </div>

            {inFreeMonth && business.current_period_end && (
              <p className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-900">
                Tem o Destaque grátis até{" "}
                {formatFreeMonthEnd(business.current_period_end)}. Nesse dia, a
                ficha volta ao plano Gratuito, sem qualquer cobrança. Se ativar
                um plano antes, a mensalidade começa logo.
              </p>
            )}

            {storeNotice && (
              <div className="space-y-2 rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
                <p>{storeNotice}</p>
                <p>
                  {cancellationScheduled ? "Ativo até" : "Próxima renovação"}:{" "}
                  <span className="font-medium text-foreground">
                    {formatDate(business.current_period_end)}
                  </span>
                </p>
              </div>
            )}

            {isPaid && !hasSubscription && !storeNotice && (
              <p className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
                Este plano foi atribuído pela {TERRA.siteName} e não tem cobranças
                nem renovação associadas.
              </p>
            )}

            {isPaid && hasSubscription && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <RefreshCw className="h-4 w-4" />
                      Estado
                    </div>

                    <p className="font-medium">
                      {cancellationScheduled
                        ? "Cancelamento agendado"
                        : business.subscription_status === "active"
                          ? "Subscrição ativa"
                          : business.subscription_status === "past_due"
                            ? "Pagamento em falta"
                          : "Subscrição inativa"}
                    </p>
                  </div>

                  <div className="rounded-lg border p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <CalendarDays className="h-4 w-4" />

                      {cancellationScheduled
                        ? `${getBusinessPlanLabel(business.plan)} disponível até`
                        : "Próxima renovação"}
                    </div>

                    <p className="font-medium">
                      {formatDate(business.current_period_end)}
                    </p>
                  </div>
                </div>

                {business.subscription_status === "past_due" &&
                  !cancellationScheduled && (
                    <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                      Não conseguimos cobrar a última mensalidade. Troque o
                      método de pagamento para manter o plano: tentamos logo a
                      cobrança em falta.
                    </p>
                  )}

                {hasActiveRenewal(business) && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="sm:flex-1"
                      onClick={() => void handleUpdatePaymentMethod()}
                      disabled={isUpdating}
                    >
                      <CreditCard className="mr-2 h-4 w-4" />
                      Trocar método de pagamento
                    </Button>

                    {canDowngradeToFeatured(business) && (
                      <Button
                        type="button"
                        variant="outline"
                        className="sm:flex-1"
                        onClick={() => setDowngradeConfirmOpen(true)}
                        disabled={isUpdating}
                      >
                        <Crown className="mr-2 h-4 w-4" />
                        Passar para Destaque
                      </Button>
                    )}
                  </div>
                )}

                {cancellationScheduled && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                    <p className="font-medium">
                      A renovação automática está cancelada.
                    </p>

                    <p className="mt-1">
                      O negócio permanece no plano {getBusinessPlanLabel(business.plan)} até ao fim do período pago.
                      Pode reativar a renovação antes dessa data.
                    </p>
                  </div>
                )}
              </>
            )}

            {!isPaid && (
              <>
                {variant === "statistics" && (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100">
                      <BarChart3 className="h-5 w-5 text-green-700" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-green-900">
                        Estatísticas disponíveis nos planos pagos
                      </h3>

                      <p className="mt-1 text-sm text-green-800">
                        O Destaque e o Premium permitem perceber como os
                        clientes interagem com o seu negócio.
                      </p>
                    </div>
                  </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col rounded-2xl border border-green-200 bg-green-50 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Crown className="size-5 fill-amber-400" />
                      </span>
                      <div className="text-right">
                        <strong className="text-xl text-green-950">4,99&nbsp;€</strong>
                        <p className="text-xs text-green-800/65">por mês</p>
                      </div>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-green-950">
                      Destaque
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-green-900/70">
                      Ganhe prioridade e transforme visitas em ações.
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-green-950">
                      <li>• Destaque e prioridade nos resultados</li>
                      <li>• Ação principal personalizada</li>
                      <li>• Estatísticas detalhadas</li>
                      <li>• {SOCIAL_POST_FEATURE}</li>
                    </ul>
                    <Button
                      type="button"
                      variant="highlight"
                      className="mt-5 w-full"
                      onClick={() => void handleActivatePlan("featured")}
                      disabled={isUpdating}
                    >
                      {activatingPlan === "featured"
                        ? "A preparar..."
                        : inFreeMonth
                          ? "Continuar com o Destaque"
                          : "Ativar Destaque"}
                    </Button>
                  </div>

                  <div className="flex flex-col rounded-2xl border border-green-950 bg-brand-premium p-5 text-white shadow-lg">
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-green-300">
                        <Megaphone className="size-5" />
                      </span>
                      <div className="text-right">
                        <strong className="text-xl">9,99&nbsp;€</strong>
                        <p className="text-xs text-white/55">por mês</p>
                      </div>
                    </div>
                    <h3 className="mt-4 text-lg font-bold">Premium</h3>
                    <p className="mt-1 text-sm leading-6 text-white/65">
                      Tudo do Destaque, mais campanhas com grande visibilidade.
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-white/90">
                      <li>• Todas as vantagens do Destaque</li>
                      <li>• Criação de campanhas</li>
                      <li>• Exposição no carrossel da página inicial</li>
                    </ul>
                    <Button
                      type="button"
                      className="mt-5 w-full bg-white text-brand-premium hover:bg-green-50"
                      onClick={() => void handleActivatePlan("premium")}
                      disabled={isUpdating}
                    >
                      {activatingPlan === "premium"
                        ? "A preparar..."
                        : "Ativar Premium"}
                    </Button>
                  </div>
                </div>

                <PlanTermsNotice />

                <Button asChild variant="link" className="h-auto self-center p-0">
                  <Link
                    href="/plano-destaque#comparacao-planos"
                    onClick={() => onOpenChange(false)}
                  >
                    Comparar todos os detalhes dos planos
                  </Link>
                </Button>
              </>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isUpdating}
            >
              Fechar
            </Button>

            {canUpgradeToPremium(business) && (
              <Button type="button" onClick={() => setUpgradeConfirmOpen(true)} disabled={isUpdating} className="bg-emerald-950 text-white hover:bg-emerald-900">
                <BadgeCheck className="mr-2 h-4 w-4" />
                {isUpdating ? "A atualizar..." : "Atualizar para Premium"}
              </Button>
            )}

            {isPaid && hasSubscription ? (
              cancellationScheduled ? (
                <Button
                  type="button"
                  onClick={handleReactivateSubscription}
                  disabled={isUpdating}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />

                  {isUpdating ? "A reativar..." : "Reativar subscrição"}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setCancelConfirmOpen(true)}
                  disabled={isUpdating}
                >
                  <CreditCard className="mr-2 h-4 w-4" />

                  {isUpdating ? "A cancelar..." : "Cancelar subscrição"}
                </Button>
              )
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={upgradeConfirmOpen} onOpenChange={setUpgradeConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Atualizar para o plano Premium?</AlertDialogTitle>

            <AlertDialogDescription>
              Cobramos agora, no método de pagamento já associado, apenas a
              diferença entre os dois planos pelos dias que faltam até{" "}
              {formatDate(business.current_period_end)}. A partir daí, o plano
              Premium custa 9,99&nbsp;€ por mês, sem fidelização.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>
              Manter Destaque
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleUpgradePremium();
              }}
              disabled={isUpdating}
            >
              {isUpdating ? "A atualizar..." : "Pagar a diferença e atualizar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={downgradeConfirmOpen}
        onOpenChange={setDowngradeConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Passar para o plano Destaque?</AlertDialogTitle>

            <AlertDialogDescription>
              O plano muda já e as campanhas deixam de estar disponíveis. O que
              pagou a mais pelos dias até{" "}
              {formatDate(business.current_period_end)}{" "}
              fica em crédito e é
              descontado nas próximas mensalidades, que passam a 4,99&nbsp;€.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>
              Manter Premium
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDowngradeFeatured();
              }}
              disabled={isUpdating}
            >
              {isUpdating ? "A mudar..." : "Passar para Destaque"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Cancelar a renovação automática?
            </AlertDialogTitle>

            <AlertDialogDescription>
              O negócio continuará no plano {getBusinessPlanLabel(business.plan)} até{" "}
              {formatDate(business.current_period_end)}. Depois dessa data, a
              subscrição termina e o negócio volta ao plano gratuito.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>
              Manter renovação
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleCancelSubscription();
              }}
              disabled={isUpdating}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isUpdating ? "A cancelar..." : "Confirmar cancelamento"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
