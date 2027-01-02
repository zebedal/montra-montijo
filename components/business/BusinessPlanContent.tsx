"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { BadgeCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

import PlanTermsNotice from "@/components/institucional/PlanTermsNotice";
import { FreeLimitNotice } from "@/components/business/FreeLimitNotice";
import { useCreateBusiness } from "@/contexts/CreateBusinessContext";
import { supabase } from "@/lib/supabase/client";
import { trackAnalyticsEvent } from "@/lib/analytics/trackAnalyticsEvent";
import {
  shouldStartAutomaticCheckout,
  SOCIAL_POST_FEATURE
} from "@/lib/business-plan";
import {
  formatFreeLimitFeature,
  formatPaidLimitFeature
} from "@/lib/free-business-limit";

type Props = {
  initialDraftId: string | null;
  initialSelectedPlan?: "featured" | "premium" | null;
  canPublishTestBusiness?: boolean;
  freeLimitReached?: boolean;
  categoryComparison?: string | null;
  hasServiceRequests?: boolean;
};

export default function BusinessPlanContent({
  initialDraftId,
  initialSelectedPlan = null,
  canPublishTestBusiness = false,
  freeLimitReached = false,
  categoryComparison = null,
  hasServiceRequests = false
}: Props) {
  const router = useRouter();
  const { clearDraft } = useCreateBusiness();

  const [draftId, setDraftId] = useState<string | null>(initialDraftId);

  const [isPublishingFree, setIsPublishingFree] = useState(false);

  const [isStartingPremium, setIsStartingPremium] = useState(false);
  const [selectedPaidPlan, setSelectedPaidPlan] = useState<"featured" | "premium" | null>(initialSelectedPlan);
  const [autoCheckoutFailed, setAutoCheckoutFailed] = useState(false);
  const autoCheckoutAttemptedRef = useRef(false);
  const [isPublishingTest, setIsPublishingTest] = useState(false);
  const [selectedTestPlan, setSelectedTestPlan] = useState<"free" | "premium" | null>(null);

  const isSubmitting =
    isPublishingFree || isStartingPremium || isPublishingTest;

  useEffect(() => {
    trackAnalyticsEvent("business_plan_view");
  }, []);

  useEffect(() => {
    if (draftId) {
      return;
    }

    let cancelled = false;

    async function loadLatestDraft() {
      const {
        data: { user },
        error: userError
      } = await supabase.auth.getUser();

      if (userError) {
        console.error("Erro ao obter o utilizador:", userError);

        return;
      }

      if (!user || cancelled) {
        return;
      }

      const { data, error } = await supabase
        .from("business_drafts")
        .select("id")
        .eq("user_id", user.id)
        .order("created_at", {
          ascending: false
        })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error("Erro ao obter o rascunho:", error);

        return;
      }

      if (!cancelled && data?.id) {
        setDraftId(data.id);
      }
    }

    loadLatestDraft();

    return () => {
      cancelled = true;
    };
  }, [draftId]);

  async function publishFree() {
    if (!draftId || isSubmitting) {
      return;
    }

    try {
      setIsPublishingFree(true);

      const response = await fetch("/api/publish-business", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          draftId,
          isFeatured: false
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Não foi possível publicar o negócio.");
      }

      clearDraft();

      trackAnalyticsEvent("business_published", { plan: "free" });
      trackAnalyticsEvent("generate_lead", {
        currency: "EUR",
        value: 0,
        lead_source: "business_publication"
      });

      toast.success("Negócio publicado com sucesso!", {
        position: "top-center"
      });

      router.replace(
        `/criar-negocio/sucesso?slug=${encodeURIComponent(data.businessSlug)}&business_id=${encodeURIComponent(data.businessId)}`
      );
    } catch (error) {
      console.error("Erro ao publicar o negócio:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Houve um erro ao publicar o negócio.",
        {
          position: "top-center"
        }
      );
    } finally {
      setIsPublishingFree(false);
    }
  }

  const choosePaidPlan = useCallback(async (
    plan: "featured" | "premium",
    automatic = false
  ) => {
    if (!draftId || isSubmitting) {
      return;
    }

    try {
      setIsStartingPremium(true);
      setSelectedPaidPlan(plan);
      trackAnalyticsEvent("business_plan_selected", { plan });

      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          draftId,
          plan
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Não foi possível iniciar o pagamento."
        );
      }

      if (!result.sessionId || !result.url) {
        throw new Error("A sessão de pagamento é inválida.");
      }

      localStorage.setItem("pendingCheckoutSession", result.sessionId);

      window.location.assign(result.url);
    } catch (error) {
      console.error("Erro ao iniciar pagamento:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar o pagamento.",
        {
          position: "top-center"
        }
      );

      setIsStartingPremium(false);
      setSelectedPaidPlan(null);

      if (automatic) {
        setAutoCheckoutFailed(true);
      }
    }
  }, [draftId, isSubmitting]);

  useEffect(() => {
    if (
      !initialSelectedPlan ||
      !shouldStartAutomaticCheckout({
        draftId,
        plan: initialSelectedPlan,
        alreadyAttempted: autoCheckoutAttemptedRef.current
      })
    ) {
      return;
    }

    autoCheckoutAttemptedRef.current = true;
    void choosePaidPlan(initialSelectedPlan, true);
  }, [choosePaidPlan, draftId, initialSelectedPlan]);

  async function publishHiddenTestBusiness(testPlan: "free" | "premium") {
    if (!draftId || isSubmitting || !canPublishTestBusiness) {
      return;
    }

    try {
      setIsPublishingTest(true);
      setSelectedTestPlan(testPlan);

      const response = await fetch("/api/publish-business", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          draftId,
          isTest: true,
          testPlan
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Não foi possível criar o negócio de teste."
        );
      }

      clearDraft();

      toast.success(`Negócio de teste ${testPlan === "premium" ? "Premium " : ""}criado e mantido oculto.`, {
        position: "top-center"
      });

      router.replace(
        `/area-cliente?business_created=${encodeURIComponent(data.businessId)}`
      );
    } catch (error) {
      console.error("Erro ao criar negócio de teste:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o negócio de teste.",
        {
          position: "top-center"
        }
      );
    } finally {
      setIsPublishingTest(false);
      setSelectedTestPlan(null);
    }
  }

  if (initialSelectedPlan && draftId && !autoCheckoutFailed) {
    const planLabel = initialSelectedPlan === "premium" ? "Premium" : "Destaque";

    return (
      <main className="mx-auto flex min-h-[55vh] w-full max-w-2xl items-center justify-center px-4 py-12">
        <div className="w-full rounded-3xl border bg-card px-6 py-12 text-center shadow-sm sm:px-10">
          <Spinner className="mx-auto h-8 w-8" />
          <h1 className="mt-6 text-2xl font-bold">
            A preparar o Plano {planLabel}
          </h1>
          <p className="mt-3 text-muted-foreground">
            A escolha já está feita. A seguir, abre a página de pagamento seguro.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-center px-4 py-10">
      <div className="mb-10 max-w-2xl text-center">
        <h1 className="text-3xl font-bold">
          Como quer publicar o seu negócio?
        </h1>

        <p className="mt-3 text-muted-foreground">
          {freeLimitReached
            ? "Escolha o plano pago que melhor serve este negócio. Os dados que preencheu estão guardados."
            : "A página gratuita é completa e não tem prazo. Os planos pagos dão mais visibilidade e pode ativá-los agora ou mais tarde."}
        </p>
      </div>

      {freeLimitReached && <FreeLimitNotice />}

      <div className="grid w-full gap-6 lg:grid-cols-3">
        <Card className="flex h-full flex-col">
          <CardHeader className="space-y-4">
            <CardTitle>Plano Gratuito</CardTitle>

            <div>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold">0&nbsp;€</span>
                <span className="pb-1 text-muted-foreground">para sempre</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Ideal para criar uma presença local completa.
              </p>
            </div>
          </CardHeader>

          <CardContent className="flex-1">
            <ul className="space-y-3">
              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Perfil público
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Fotografias
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Contactos
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Horário de funcionamento
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Presença nas categorias e pesquisas
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Serviços, especialidades e perguntas frequentes
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                {formatFreeLimitFeature()}
              </li>

              {hasServiceRequests && (
                <li className="flex items-center gap-2">
                  <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                  Pedidos de clientes
                </li>
              )}
            </ul>

          </CardContent>

          <CardFooter className="mt-auto">
            <Button
              type="button"
              onClick={publishFree}
              className="w-full"
              size="lg"
              disabled={!draftId || isSubmitting || freeLimitReached}
            >
              {freeLimitReached ? (
                "Limite atingido"
              ) : isPublishingFree ? (
                <span className="flex items-center gap-2">
                  <Spinner />A publicar negócio...
                </span>
              ) : (
                "Publicar gratuitamente"
              )}
            </Button>
          </CardFooter>
        </Card>

        <Card className={`relative flex h-full flex-col border-primary-green shadow-lg ${selectedPaidPlan === "featured" ? "ring-2 ring-amber-400 ring-offset-2" : ""}`}>
          {selectedPaidPlan === "featured" && !isStartingPremium && (
            <span className="absolute right-4 top-4 z-10 whitespace-nowrap rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 shadow-sm">
              Pré-selecionado
            </span>
          )}
          <CardHeader className="space-y-4">
            <CardTitle className={`flex items-center gap-2 ${selectedPaidPlan === "featured" ? "pr-28" : ""}`}>
              <Sparkles className="h-5 w-5 text-primary-green" />
              Plano Destaque
            </CardTitle>

            <div>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold">4,99&nbsp;€</span>

                <span className="pb-1 text-muted-foreground">/ mês</span>
              </div>

              <p className="mt-2 text-sm text-muted-foreground">
                Sem fidelização. Cancele quando quiser.
              </p>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-6">
            {categoryComparison && (
              <p className="rounded-xl bg-green-50 p-4 text-sm leading-6 text-green-950">
                {categoryComparison}
              </p>
            )}

            <ul className="space-y-3">
              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Tudo incluído no plano gratuito
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Destaque na página inicial
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Prioridade nos resultados de pesquisa
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Botão de ação personalizado
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                Acesso a estatísticas do negócio
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                {SOCIAL_POST_FEATURE}
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                <span>
                  Badge <strong>“Destaque”</strong> no perfil
                </span>
              </li>

              <li className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" />
                {formatPaidLimitFeature()}
              </li>
            </ul>

            <Button
              type="button"
              onClick={() => choosePaidPlan("featured")}
              variant="highlight"
              className="mt-auto w-full"
              size="lg"
              disabled={!draftId || isSubmitting}
            >
              {isStartingPremium && selectedPaidPlan === "featured" ? (
                <span className="flex items-center gap-2">
                  <Spinner />A preparar pagamento...
                </span>
              ) : (
                "Ativar Plano Destaque"
              )}
            </Button>
          </CardContent>
        </Card>

        <Card className={`relative flex h-full flex-col border-emerald-800 bg-emerald-950 text-white shadow-xl ${selectedPaidPlan === "premium" ? "ring-2 ring-emerald-400 ring-offset-2" : ""}`}>
          {selectedPaidPlan === "premium" && !isStartingPremium && (
            <span className="absolute right-4 top-4 z-10 whitespace-nowrap rounded-full bg-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-950 shadow-sm">
              Pré-selecionado
            </span>
          )}
          <CardHeader className="space-y-4">
            <CardTitle className={`flex items-center gap-2 ${selectedPaidPlan === "premium" ? "pr-28" : ""}`}>
              <Sparkles className="h-5 w-5 text-emerald-300" />
              Plano Premium
            </CardTitle>
            <div>
              <div className="flex items-end gap-2"><span className="text-4xl font-bold">9,99&nbsp;€</span><span className="pb-1 text-white/60">/ mês</span></div>
              <p className="mt-2 text-sm text-white/65">Promova ofertas e eventos com campanhas. Sem fidelização.</p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-6">
            <ul className="space-y-3">
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Tudo incluído no Plano Destaque</li>
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Criação de campanhas visuais</li>
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Exposição no carrossel da página inicial</li>
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Campanha na página do negócio</li>
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Métricas de visualizações e cliques</li>
              <li className="flex items-center gap-2"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300" />Selo Premium no perfil do negócio</li>
            </ul>
            <Button type="button" onClick={() => choosePaidPlan("premium")} className="mt-auto w-full bg-white text-emerald-950 hover:bg-emerald-50" size="lg" disabled={!draftId || isSubmitting}>
              {isStartingPremium && selectedPaidPlan === "premium" ? <span className="flex items-center gap-2"><Spinner />A preparar pagamento...</span> : "Ativar Plano Premium"}
            </Button>
          </CardContent>
        </Card>
      </div>

      <PlanTermsNotice className="mt-6" />

      {canPublishTestBusiness && (
        <div className="mt-6 w-full rounded-xl border border-dashed border-amber-400 bg-amber-50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-amber-950">
                Ferramenta de administrador
              </p>
              <p className="mt-1 text-sm text-amber-800">
                Crie este negócio como Gratuito ou Premium sem pagamento e
                mantenha-o fora das páginas públicas, pesquisas e sitemap.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => publishHiddenTestBusiness("free")}
                disabled={!draftId || isSubmitting}
                className="border-amber-500 bg-white text-amber-950 hover:bg-amber-100"
              >
                {isPublishingTest && selectedTestPlan === "free" ? (
                  <span className="flex items-center gap-2"><Spinner />A criar Gratuito...</span>
                ) : (
                  "Criar teste Gratuito"
                )}
              </Button>
              <Button
                type="button"
                onClick={() => publishHiddenTestBusiness("premium")}
                disabled={!draftId || isSubmitting}
                className="bg-emerald-950 text-white hover:bg-emerald-900"
              >
                {isPublishingTest && selectedTestPlan === "premium" ? (
                  <span className="flex items-center gap-2"><Spinner />A criar Premium...</span>
                ) : (
                  "Criar teste Premium"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
