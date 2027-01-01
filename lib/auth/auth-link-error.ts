export type AuthLinkErrorCode =
  | "invalid_or_expired_auth_link"
  | "invalid_auth_link"
  | "auth_failed";

export type AuthNotice = {
  title: string;
  description: string;
  action: "resend-confirmation" | "recover-password" | "none";
};

export const EMAIL_NOT_CONFIRMED_NOTICE: AuthNotice = {
  title: "Falta confirmar o seu email",
  description:
    "Para entrar, abra o link de confirmação que lhe enviámos. Se já expirou ou não o encontra, peça um novo.",
  action: "resend-confirmation"
};

/*
 * Quando o Supabase rejeita um link antes de chegar ao callback, devolve
 * error e error_code no endereço. Só otp_expired significa que o link
 * expirou ou já foi usado; os restantes incluem, por exemplo, o cancelamento
 * do início de sessão com o Google.
 */
export function getCallbackErrorCode(
  searchParams: URLSearchParams
): AuthLinkErrorCode {
  if (searchParams.get("error_code") === "otp_expired") {
    return "invalid_or_expired_auth_link";
  }

  return searchParams.has("error") ? "auth_failed" : "invalid_auth_link";
}

export function getAuthNotice(
  errorCode: string | null,
  flow: string | null
): AuthNotice | null {
  if (errorCode === "auth_failed") {
    return {
      title: "Não foi possível iniciar sessão",
      description: "O acesso não foi concluído. Tente novamente.",
      action: "none"
    };
  }

  if (
    errorCode !== "invalid_or_expired_auth_link" &&
    errorCode !== "invalid_auth_link"
  ) {
    return null;
  }

  if (flow === "recovery") {
    return {
      title: "O link de recuperação já não é válido",
      description:
        "O link pode ter expirado ou já ter sido usado. Peça um novo para definir a sua palavra-passe.",
      action: "recover-password"
    };
  }

  return {
    title: "Este link já não é válido",
    description:
      "O link pode ter expirado ou já ter sido usado. Se já confirmou o seu email, inicie sessão normalmente. Caso contrário, peça um novo link.",
    action: "resend-confirmation"
  };
}

export function getAuthErrorMessage(
  code: string | undefined,
  fallback = "Tente novamente dentro de alguns instantes."
): string {
  if (code === "captcha_failed") {
    return "Não conseguimos confirmar que não é um robô. Atualize a página e tente novamente. Se usa um bloqueador de anúncios, desative-o neste site.";
  }

  if (code === "user_already_exists" || code === "email_exists") {
    return "Já existe uma conta com este email. Inicie sessão com a palavra-passe que já usa ou recupere-a.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit"
  ) {
    return "Foram feitos vários pedidos seguidos. Aguarde um pouco e tente novamente.";
  }

  return fallback;
}
