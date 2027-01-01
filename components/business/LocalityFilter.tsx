import Link from "next/link";

import { getBusinessesHref, LOCALITY_FILTERS } from "@/lib/locality-filter";
import { cn } from "@/lib/utils";

/** «Todas», o concelho da montra e os vizinhos. Sem vizinhos, não aparece. */
export default function LocalityFilter({ current }: { current?: string }) {
  if (LOCALITY_FILTERS.length < 2) return null;

  return (
    <nav
      aria-label="Filtrar por localidade"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="w-full text-sm sm:mr-1 sm:w-auto text-muted-foreground">Localidade:</span>
      {[{ slug: undefined, name: "Todas" }, ...LOCALITY_FILTERS].map(
        ({ slug, name }) => (
          <Link
            key={name}
            href={getBusinessesHref({ local: slug })}
            aria-current={slug === current ? "true" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition-colors",
              slug === current
                ? "border-brand-forest bg-brand-forest text-white"
                : "bg-card text-brand-ink hover:border-brand-primary hover:text-brand-primary"
            )}
          >
            {name}
          </Link>
        )
      )}
    </nav>
  );
}
