"use client";

import { useCallback, useEffect, useRef } from "react";

import { loadCaptcha, requestCaptchaToken } from "@/lib/auth/captcha";

/**
 * Põe `containerRef` num `div` vazio junto ao botão: é aí que a Cloudflare
 * mostra a caixa de confirmação, nos raros casos em que precisa dela.
 */
export function useCaptcha() {
  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Adianta o carregamento. Se falhar, getCaptchaToken volta a tentar.
    loadCaptcha().catch(() => {});

    return () => abortRef.current?.abort();
  }, []);

  const getCaptchaToken = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    return requestCaptchaToken(containerRef.current, abortRef.current.signal);
  }, []);

  return { containerRef, getCaptchaToken };
}
