type LegalOwnerEnv = {
  LEGAL_OWNER_NAME?: string;
  LEGAL_OWNER_TAX_ID?: string;
  LEGAL_OWNER_ADDRESS?: string;
};

/**
 * Quem vende os planos, como a lei pede (artigo 10.º do Decreto-Lei 7/2004). Os
 * dados ficam só na Vercel, porque o repositório é público: ver
 * `docs/informacao-legal.md`. Sem os três, a página não existe.
 */
export function getLegalOwner(env: LegalOwnerEnv = process.env as LegalOwnerEnv) {
  const name = env.LEGAL_OWNER_NAME?.trim();
  const taxId = env.LEGAL_OWNER_TAX_ID?.trim();
  const address = env.LEGAL_OWNER_ADDRESS?.trim();

  return name && taxId && address ? { name, taxId, address } : null;
}
