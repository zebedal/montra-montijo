import { APPROVED_INVITATION_BATCHES, DEMAND_NOTES } from "@/terra/invitations";

export function getInvitationDemandNote(slug: string): string | null {
  return DEMAND_NOTES[slug] ?? null;
}

/** As fichas a convidar hoje, na hora de Lisboa. Fora dos dias aprovados, nenhuma. */
export function getApprovedInvitationSlugs(now: Date): string[] {
  // O formato sueco escreve a data como AAAA-MM-DD.
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Lisbon"
  }).format(now);

  return (
    APPROVED_INVITATION_BATCHES.find((batch) => batch.date === today)?.slugs ??
    []
  );
}
