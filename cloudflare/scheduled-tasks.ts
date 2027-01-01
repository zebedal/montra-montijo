/**
 * As tarefas de `vercel.json` no formato da Cloudflare, em UTC. Nos dias da
 * semana usa-se o nome: na Cloudflare, `1` é domingo e não segunda-feira.
 */
export const SCHEDULED_TASKS: Record<string, string> = {
  "0 9 1 * *": "/api/cron/send-monthly-free-business-reports",
  "0 10 * * *": "/api/cron/send-incomplete-business-profile-reminders",
  "0 8 * * MON": "/api/cron/send-weekly-summary",
  "0 7 * * *": "/api/cron/manage-free-months",
  "0 5 * * *": "/api/cron/sync-town-events",
  "0 17 * * *": "/api/cron/publish-social-posts",
  "0 19 * * *": "/api/cron/publish-social-posts"
};
