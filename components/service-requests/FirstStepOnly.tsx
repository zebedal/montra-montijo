"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

/** Esconde a apresentação depois do primeiro passo, para não distrair. */
export default function FirstStepOnly({ children }: { children: ReactNode }) {
  const step = Number(useSearchParams().get("passo")) || 1;
  return step > 1 ? null : children;
}
