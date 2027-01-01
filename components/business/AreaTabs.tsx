import Link from "next/link";

import { NEIGHBOURS } from "@/lib/neighbours";
import { cn } from "@/lib/utils";

/** Escolher entre todos os negócios e os de um concelho vizinho. */
export default function AreaTabs({ current }: { current?: string }) {
  if (NEIGHBOURS.length === 0) return null;

  const tabs = [
    { label: "Todos", href: "/negocios", active: !current },
    ...NEIGHBOURS.map(({ slug, name }) => ({
      label: name,
      href: `/concelhos/${slug}`,
      active: slug === current
    }))
  ];

  return (
    <nav aria-label="Escolher o concelho" className="flex flex-wrap gap-2">
      {tabs.map(({ label, href, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition-colors",
            active
              ? "border-brand-forest bg-brand-forest text-white"
              : "bg-card text-brand-ink hover:border-brand-primary hover:text-brand-primary"
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
