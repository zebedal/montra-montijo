import Link from "next/link";
import { Check } from "lucide-react";

import {
  MAX_REQUEST_RECIPIENTS,
  type RequestBusinessOption
} from "@/lib/service-request-routing";

type Props = {
  options: RequestBusinessOption[];
  selected: string[];
  error?: string;
  onChange: (ids: string[]) => void;
};

/** A pessoa sabe para quem segue o pedido e pode tirar quem não quer. */
export default function RecipientPicker({
  options,
  selected,
  error,
  onChange
}: Props) {
  const isFull = selected.length >= MAX_REQUEST_RECIPIENTS;

  return (
    <fieldset aria-describedby="recipients-help">
      <legend className="font-semibold">Quem recebe o pedido</legend>
      <p id="recipients-help" className="mt-1 text-sm text-muted-foreground">
        {options.length > MAX_REQUEST_RECIPIENTS
          ? `Segue para ${MAX_REQUEST_RECIPIENTS} negócios no máximo. Para trocar, tire um e escolha outro.`
          : "Pode tirar quem não quiser."}
      </p>
      <ul className="mt-3 divide-y divide-brand-line border-y border-brand-line">
        {options.map((option) => {
          const isSelected = selected.includes(option.id);
          return (
            <li key={option.id} className="flex items-center gap-3">
              <label className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-4 py-2 has-disabled:cursor-not-allowed has-disabled:opacity-50">
                <input
                  type="checkbox"
                  name="recipients"
                  checked={isSelected}
                  disabled={!isSelected && isFull}
                  onChange={() =>
                    onChange(
                      isSelected
                        ? selected.filter((id) => id !== option.id)
                        : [...selected, option.id]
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
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
