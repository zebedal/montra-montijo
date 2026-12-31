type Result<Data> =
  | { data: Data; error?: undefined; isMissing?: undefined }
  | { data?: undefined; error: string; isMissing: boolean };

/** Chama as rotas dos pedidos. Nunca lança erros: devolve o texto a mostrar. */
export async function callRequestApi<Data>(
  path: "" | "/tracking" | "/business",
  body: object
): Promise<Result<Data>> {
  try {
    const response = await fetch(`/api/service-requests${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json();
    return response.ok
      ? { data: result as Data }
      : {
          error: result.error ?? "Não foi possível concluir. Tente outra vez.",
          isMissing: response.status === 404
        };
  } catch {
    return {
      error: "Sem ligação. Confirme a internet e tente outra vez.",
      isMissing: false
    };
  }
}

/**
 * O código vai depois do `#`: essa parte do endereço nunca sai do browser, por
 * isso não aparece em registos, estatísticas nem noutros sites.
 */
export const getTrackingPath = (token: string) =>
  `/fazer-pedido/acompanhar#${token}`;

export const getBusinessPath = (token: string) =>
  `/fazer-pedido/negocio#${token}`;
