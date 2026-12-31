"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  getHeroVariant,
  type HeroVariant
} from "@/components/service-requests/RequestHero";
import { cn } from "@/lib/utils";

const OPTIONS: { variant: HeroVariant; label: string }[] = [
  { variant: "a", label: "A. Verde" },
  { variant: "b", label: "B. Fotografia" }
];

/** Só na versão de teste, para comparar os dois topos. */
export default function HeroSwitch() {
  const current = getHeroVariant(useSearchParams().get("topo"));

  return (
    <nav
      aria-label="Comparar o topo da página"
      className="flex items-center justify-center gap-2 border-b bg-white px-4 py-1 text-sm"
    >
      {OPTIONS.map(({ variant, label }) => (
        <Link
          key={variant}
          href={`/fazer-pedido?topo=${variant}`}
          replace
          scroll={false}
          aria-current={current === variant ? "true" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-full px-4 font-medium",
            current === variant
              ? "bg-brand-ink text-white"
              : "underline underline-offset-4"
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
