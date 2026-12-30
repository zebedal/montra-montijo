/** Leva ao login e guarda a página pedida, para voltar a ela depois. */
export function getClientAreaLoginPath(pathname: string, search = "") {
  return `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
}

/** Só pede login se a sessão faltar ou for inválida, não se o serviço falhar. */
export function needsLogin(error: { status?: number } | null) {
  const status = error?.status;
  return Boolean(status && status >= 400 && status < 500 && status !== 429);
}
