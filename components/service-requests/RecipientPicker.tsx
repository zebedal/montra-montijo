import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import type { RequestBusinessOption } from "@/lib/service-request-routing";

type Props = {
  options: RequestBusinessOption[];
  excluded: string[];
  error?: string;
  onChange: (excluded: string[]) => void;
};

/** Segue para todos. Quem quiser, abre a lista e tira algum. */
export default function RecipientPicker({
  options,
  excluded,
  error,
  onChange
}: Props) {
  const count = options.filter(({ id }) => !excluded.includes(id)).length;

  return (
    <div>
      <details className="group border-y">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
          <span aria-live="polite">
            <span className="block font-semibold">
              {count === 1
                ? "1 negócio recebe o seu pedido"
                : `${count} negócios recebem o seu pedido`}
            </span>
            <span className="block text-sm text-muted-foreground">
              {options.length === 1
                ? "Ver quem é"
                : "Ver quem são ou tirar algum"}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <ul className="divide-y border-t">
          {options.map((option) => (
            <li key={option.id} className="flex items-center gap-3">
              <label className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-4 py-2">
                <input
                  type="checkbox"
                  name="recipients"
                  checked={!excluded.includes(option.id)}
                  onChange={() =>
                    onChange(
                      excluded.includes(option.id)
                        ? excluded.filter((id) => id !== option.id)
                        : [...excluded, option.id]
                    )
                  }
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-md border border-brand-ink/40 text-transparent peer-checked:border-green-700 peer-checked:bg-green-700 peer-checked:text-white peer-focus-visible:ring-3 peer-focus-visible:ring-green-600/30"
                >
                  <Check className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{option.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {option.locality}
                  </span>
                </span>
              </label>
              {option.slug && (
                <Link
                  href={`/negocio/${option.slug}`}
                  target="_blank"
                  aria-label={`Ver a página de ${option.name} num novo separador`}
                  className="flex min-h-12 items-center px-2 text-sm font-semibold text-green-800 underline underline-offset-4"
                >
                  Ver página
                </Link>
              )}
            </li>
          ))}
        </ul>
      </details>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
