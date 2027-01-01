"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { isAuthError } from "@supabase/supabase-js";
import { toast } from "sonner";

import { useCaptcha } from "@/components/auth/useCaptcha";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAuthErrorMessage,
  type AuthNotice
} from "@/lib/auth/auth-link-error";
import { supabase } from "@/lib/supabase/client";
import { Routes } from "@/types";

type AuthNoticePanelProps = {
  notice: AuthNotice;
  initialEmail?: string;
  emailRedirectTo: string;
};

export default function AuthNoticePanel({
  notice,
  initialEmail = "",
  emailRedirectTo
}: AuthNoticePanelProps) {
  const [email, setEmail] = useState(initialEmail);
  const [isSending, setIsSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { containerRef, getCaptchaToken } = useCaptcha();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || isSending) {
      return;
    }

    setIsSending(true);

    try {
      const captchaToken = await getCaptchaToken();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo, captchaToken }
      });

      if (error) {
        throw error;
      }

      setSentTo(normalizedEmail);
    } catch (error) {
      console.error("Erro ao reenviar o email de confirmação:", error);

      toast.error("Não foi possível enviar um novo link.", {
        description: getAuthErrorMessage(
          isAuthError(error) ? error.code : undefined
        )
      });
    } finally {
      setIsSending(false);
    }
  }

  /*
   * O Supabase não indica se a conta existe ou se já está confirmada,
   * por isso a mensagem não pode garantir que o email foi enviado.
   */
  if (sentTo) {
    return (
      <Alert role="status">
        <AlertTitle>Verifique o seu email</AlertTitle>
        <AlertDescription>
          <p>
            Se existir uma conta por confirmar com o endereço{" "}
            <span className="wrap-anywhere font-medium text-foreground">
              {sentTo}
            </span>
            , vai receber um novo link. Abra-o assim que o receber e veja também
            a pasta de spam.
          </p>
          <p>
            Não recebeu nada? A conta pode já estar confirmada. Inicie sessão ou{" "}
            <Link href={Routes.RECUPERAR_PASSWORD}>
              recupere a palavra-passe
            </Link>
            .
          </p>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert>
      <CircleAlert className="text-amber-600!" />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription>{notice.description}</AlertDescription>

      {notice.action === "recover-password" && (
        <Button asChild variant="outline" className="col-span-full mt-3 w-full">
          <Link href={Routes.RECUPERAR_PASSWORD}>Pedir um novo link</Link>
        </Button>
      )}

      {notice.action === "resend-confirmation" && (
        <form
          onSubmit={handleSubmit}
          className="col-span-full mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
        >
          <Input
            type="email"
            required
            placeholder="Email da conta"
            aria-label="Email da conta a confirmar"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSending}
            className="sm:w-auto sm:flex-1"
          />

          <Button type="submit" variant="outline" disabled={isSending}>
            {isSending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSending ? "A enviar..." : "Enviar novo link"}
          </Button>

          <div ref={containerRef} className="w-full empty:hidden" />
        </form>
      )}
    </Alert>
  );
}
