type DraftImage = {
  draft_id: string;
  created_at: string;
  finalized_at: string | null;
};

/**
 * Uma imagem temporária pode ser apagada 24 horas depois de o negócio ser
 * publicado ou de ter sido carregada sem rascunho. As imagens são carregadas
 * antes de o rascunho ser guardado, por isso as recentes ficam sempre.
 */
export function canDeleteDraftImage(
  image: DraftImage,
  existingDraftIds: Set<string>,
  cutoff: Date
) {
  if (image.finalized_at) return new Date(image.finalized_at) < cutoff;

  return (
    !existingDraftIds.has(image.draft_id) && new Date(image.created_at) < cutoff
  );
}
