import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import {
  getCallbackErrorCode,
  type AuthLinkErrorCode
} from "@/lib/auth/auth-link-error";
import { getSafeNextPath } from "@/lib/auth/safe-next-path";
import { createClient } from "@/lib/supabase/server";
import { Routes } from "@/types";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const next = requestUrl.searchParams.get("next");
  const flow = requestUrl.searchParams.get("flow");

  const safeNext = getSafeNextPath(next, Routes.AREA_CLIENTE);

  const supabase = await createClient();

  let userId: string | undefined;
  let userEmail: string | undefined;

  /*
   * Confirmação de signup através de token_hash.
   *
   * Este fluxo não depende do code_verifier PKCE guardado
   * no browser onde a conta foi criada.
   */
  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType
    });

    if (error) {
      console.error("Erro ao verificar token de autenticação:", {
        message: error.message,
        code: error.code,
        status: error.status,
        type,
        flow
      });

      return redirectToAuthError(
        requestUrl,
        "invalid_or_expired_auth_link",
        flow
      );
    }

    userId = data.user?.id;
    userEmail = data.user?.email;
  } else if (code) {
    /*
     * Fluxo PKCE atual, usado sobretudo na recuperação
     * de palavra-passe e mantido por compatibilidade.
     */
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error("Erro ao trocar código por sessão:", {
        message: error.message,
        code: error.code,
        status: error.status,
        flow
      });

      return redirectToAuthError(
        requestUrl,
        "invalid_or_expired_auth_link",
        flow
      );
    }

    userId = data.user?.id;
    userEmail = data.user?.email;
  } else {
    return redirectToAuthError(
      requestUrl,
      getCallbackErrorCode(requestUrl.searchParams),
      flow
    );
  }

  /*
   * Numa base de dados partilhada, o perfil pode ainda não existir neste site:
   * por exemplo, quando a conta nasceu com o Google ou noutro site. Sem perfil,
   * o email de boas-vindas não sai. Uma falha não impede a entrada.
   */
  if (userId) {
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });

    if (error) console.error("Erro ao criar o perfil em falta:", error);
  }

  /*
   * Só enviar o email de boas-vindas após a confirmação
   * de uma conta nova.
   *
   * Uma falha no email nunca bloqueia a autenticação. Por isso o módulo só é
   * carregado aqui: sem SUPABASE_SERVICE_ROLE_KEY, falha logo ao carregar.
   */
  if (flow === "signup" && userId && userEmail) {
    try {
      const { sendWelcomeEmailOnce } = await import(
        "@/lib/resend/sendWelcomeEmailOnce"
      );
      const result = await sendWelcomeEmailOnce({
        userId,
        email: userEmail
      });

      console.log(
        result.alreadySent
          ? "Email de boas-vindas já tinha sido enviado."
          : "Email de boas-vindas enviado com sucesso.",
        { userId }
      );
    } catch (welcomeEmailError) {
      console.error(
        "Conta confirmada, mas falhou o email de boas-vindas:",
        welcomeEmailError
      );
    }
  }

  return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
}

function redirectToAuthError(
  requestUrl: URL,
  errorCode: AuthLinkErrorCode,
  flow: string | null
) {
  const loginUrl = new URL(Routes.LOGIN, requestUrl.origin);

  loginUrl.searchParams.set("error", errorCode);

  if (flow === "signup" || flow === "recovery") {
    loginUrl.searchParams.set("flow", flow);
  }

  return NextResponse.redirect(loginUrl);
}
