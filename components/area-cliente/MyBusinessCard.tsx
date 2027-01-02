"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  BadgeCheck,
  BarChart3,
  Building2,
  ChevronRight,
  EllipsisVertical,
  ExternalLink,
  Mail,
  MapPin,
  MousePointerClick,
  Pencil,
  Trash2,
  TriangleAlert
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

import SubscriptionDialog from "@/components/area-cliente/SubscriptionDialog";
import DeleteBusinessDialog from "@/components/area-cliente/DeleteBusinessDialog";

import { formatFreeMonthEnd, isInFreeMonth } from "@/lib/free-month";
import type { OwnedBusinessSummary } from "@/types/business";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

type Props = {
  business: OwnedBusinessSummary;
  canSendTestReport?: boolean;
  /** Abre logo a escolha do plano, a partir do link do relatório mensal. */
  openPlanChoice?: boolean;
};

export default function MyBusinessCard({
  business,
  canSendTestReport = false,
  openPlanChoice = false
}: Props) {
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState<{
    open: boolean;
    variant?: "subscription" | "statistics";
  }>({
    open: openPlanChoice,
    variant: "subscription"
  });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSendingTestReport, setIsSendingTestReport] = useState(false);
  const router = useRouter();
  const inFreeMonth = isInFreeMonth(business);
  const canManagePremium = business.is_visible || canSendTestReport;

  function handleStatisticsClick() {
    setDropdownOpen(false);

    if (business.plan !== "free") {
      router.push(`/area-cliente/negocio/${business.slug}/estatisticas`);
      return;
    }

    setSubscriptionDialogOpen({ open: true, variant: "statistics" });
  }

  async function sendTestReport() {
    if (isSendingTestReport) {
      return;
    }

    try {
      setIsSendingTestReport(true);

      const response = await fetch(
        "/api/cron/send-monthly-free-business-reports",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            businessId: business.id
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Não foi possível enviar o relatório de teste."
        );
      }

      toast.success("Relatório de teste enviado para o seu email.", {
        position: "top-center"
      });
      setDropdownOpen(false);
    } catch (error) {
      console.error("Erro ao enviar relatório de teste:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o relatório de teste.",
        {
          position: "top-center"
        }
      );
    } finally {
      setIsSendingTestReport(false);
    }
  }

  return (
    <>
      <div className="rounded-2xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex min-w-0 items-center gap-4 md:flex-1">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
              {business.logo_url ? (
                <Image
                  src={business.logo_url}
                  alt={business.name}
                  width={80}
                  height={80}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-8 w-8 text-muted-foreground" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="min-w-0 max-w-full break-words text-xl font-semibold">
                  {business.name}
                </h2>

                <BusinessPlanBadge plan={business.plan} showFree />

                {!business.is_visible && (
                  <Badge
                    variant="outline"
                    className="border-amber-500 text-amber-800"
                  >
                    Teste · oculto
                  </Badge>
                )}
              </div>

              {business.category && (
                <p className="text-sm text-muted-foreground">
                  {business.category.name}
                </p>
              )}

              {inFreeMonth && business.current_period_end && (
                <p className="mt-1 text-sm font-medium text-green-700">
                  Destaque grátis até{" "}
                  {formatFreeMonthEnd(business.current_period_end)}
                </p>
              )}

              {business.plan !== "free" && business.cancel_at_period_end && (
                <p className="mt-1 flex items-center gap-1 text-sm font-medium text-amber-700">
                  <TriangleAlert className="h-4 w-4 shrink-0" />
                  Renovação cancelada
                </p>
              )}

              {business.city && (
                <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">{business.city}</span>
                </div>
              )}

              {typeof business.profile_completion === "number" &&
                business.profile_completion < 100 && (
                <div className="mt-3 max-w-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium">Perfil completo</span>
                    <span className="text-muted-foreground">
                      {business.profile_completion}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-green-600 transition-[width]"
                      style={{ width: `${business.profile_completion}%` }}
                    />
                  </div>
                  <Link
                    href={`/area-cliente/negocio/${business.id}/editar`}
                    className="group inline-flex items-center gap-0.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Completar página
                    <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
                )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            {(business.is_visible || canSendTestReport) && (
              <Button asChild variant="outline">
                <Link href={`/negocio/${business.slug}`}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Ver página
                </Link>
              </Button>
            )}

            {canSendTestReport && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void sendTestReport()}
                disabled={isSendingTestReport}
              >
                <Mail className="mr-2 h-4 w-4" />
                {isSendingTestReport ? "A enviar..." : "Testar relatório"}
              </Button>
            )}

            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Mais opções para ${business.name}`}
                >
                  <EllipsisVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link
                    href={`/area-cliente/negocio/${business.id}/editar`}
                    className="cursor-pointer"
                  >
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar negócio
                  </Link>
                </DropdownMenuItem>

                {canManagePremium && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        setSubscriptionDialogOpen({
                          open: true,
                          variant: "subscription"
                        });
                        setDropdownOpen(false);
                      }}
                      className="cursor-pointer"
                    >
                      <BadgeCheck className="mr-2 h-4 w-4" />
                      {business.plan !== "free" && !inFreeMonth
                        ? "Gerir subscrição"
                        : "Escolher plano"}
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        handleStatisticsClick();
                      }}
                      className="cursor-pointer"
                    >
                      <BarChart3 className="mr-2 h-4 w-4" />
                      Estatísticas
                    </DropdownMenuItem>
                  </>
                )}

                {business.plan !== "free" && (
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/area-cliente/negocio/${business.id}/editar#acao-principal`}
                      className="cursor-pointer"
                    >
                      <MousePointerClick className="mr-2 h-4 w-4" />
                      Configurar ação principal
                    </Link>
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    setDeleteOpen(true);
                    setDropdownOpen(false);
                  }}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Apagar negócio
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {subscriptionDialogOpen.open && (
        <SubscriptionDialog
          open={subscriptionDialogOpen.open}
          onOpenChange={(open) =>
            setSubscriptionDialogOpen((current) => ({
              ...current,
              open
            }))
          }
          variant={subscriptionDialogOpen.variant}
          business={business}
        />
      )}

      {deleteOpen && (
        <DeleteBusinessDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          business={{
            id: business.id,
            name: business.name,
            plan: business.plan,
            stripe_subscription_id: business.stripe_subscription_id,
            subscription_status: business.subscription_status,
            cancel_at_period_end: business.cancel_at_period_end,
            store_subscription: business.store_subscription
          }}
        />
      )}
    </>
  );
}
