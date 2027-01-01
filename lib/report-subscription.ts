/**
 * A escolha vale para os relatórios mensais e para o lembrete de completar a
 * página. Fica em `app_metadata`, que o utilizador não consegue alterar
 * diretamente no browser.
 */
export function hasUnsubscribedFromMonthlyReports(appMetadata: unknown) {
  if (!appMetadata || typeof appMetadata !== "object") {
    return false;
  }

  return (
    "monthly_business_reports_unsubscribed" in appMetadata &&
    appMetadata.monthly_business_reports_unsubscribed === true
  );
}

/** Só os campos a mudar: junta-os ao `app_metadata` existente antes de gravar. */
export function getReportSubscriptionMetadata(enabled: boolean, now: Date) {
  return {
    monthly_business_reports_unsubscribed: !enabled,
    monthly_business_reports_unsubscribed_at: enabled ? null : now.toISOString()
  };
}
