"use client";

import { useCallback, useEffect, useState } from "react";

import { callRequestApi } from "@/components/service-requests/request-api";

type Access = { token: string } | { recipientId: string };

/** Abre um pedido pelo código do endereço, ou pela sessão do dono. */
export function useRequestAccess<Data>(
  path: "/tracking" | "/business",
  recipientId?: string | null
) {
  const [access, setAccess] = useState<Access | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [isMissing, setIsMissing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    async function open() {
      const next: Access = recipientId
        ? { recipientId }
        : { token: window.location.hash.slice(1) };
      const result = await callRequestApi<Data>(path, {
        ...next,
        action: "read"
      });
      if (!isCurrent) return;
      setAccess(next);
      setData(result.data ?? null);
      setError(result.error ?? "");
      setIsMissing(Boolean(result.isMissing));
    }

    void open();
    window.addEventListener("hashchange", open);
    return () => {
      isCurrent = false;
      window.removeEventListener("hashchange", open);
    };
  }, [path, recipientId]);

  /** Devolve `true` se ficou guardado. */
  const act = useCallback(
    async (action: object) => {
      setIsSaving(true);
      const result = await callRequestApi<Data>(path, { ...access, ...action });
      setIsSaving(false);
      setError(result.error ?? "");
      if (result.data === undefined) return false;
      setData(result.data);
      return true;
    },
    [access, path]
  );

  return {
    token: access && "token" in access ? access.token : "",
    data,
    error,
    isMissing,
    isSaving,
    act
  };
}
