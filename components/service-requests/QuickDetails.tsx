import {
  getDetailOptions,
  hasDetail,
  toggleDetail
} from "@/lib/service-request-details";

type Props = {
  service: string;
  details: string;
  onChange: (details: string) => void;
};

/** Dá pormenores com um toque, para ninguém ter de escrever no telemóvel. */
export default function QuickDetails({ service, details, onChange }: Props) {
  const rows = getDetailOptions(service);
  if (rows.length === 0) return null;

  return (
    <div role="group" aria-labelledby="request-details">
      <p id="request-details" className="font-semibold">
        Ajude o negócio a perceber{" "}
        <span className="font-normal text-muted-foreground">(facultativo)</span>
      </p>
      <div className="mt-3 space-y-3">
        {rows.map((row) => (
          <div key={row[0]} className="flex flex-wrap gap-2">
            {row.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={hasDetail(details, option)}
                onClick={() => onChange(toggleDetail(service, details, option))}
                className="min-h-11 cursor-pointer rounded-xl border border-brand-ink/20 bg-white px-4 text-base outline-none transition-colors hover:border-green-500 focus-visible:ring-3 focus-visible:ring-green-600/30 aria-pressed:border-green-700 aria-pressed:bg-brand-mint aria-pressed:font-semibold"
              >
                {option}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
