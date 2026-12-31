import Link from "next/link";
import { Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RequestBusinessOption } from "@/lib/service-request-routing";

export default function BusinessPhones({
  businesses
}: {
  businesses: RequestBusinessOption[];
}) {
  return (
    <ul className="mt-4 divide-y divide-brand-line border-y border-brand-line">
      {businesses.map((business) => (
        <li
          key={business.id}
          className="flex items-center justify-between gap-4 py-3"
        >
          <div className="min-w-0">
            <Link
              href={`/negocio/${business.slug}`}
              className="font-semibold hover:underline"
            >
              {business.name}
            </Link>
            <p className="text-sm text-muted-foreground">{business.locality}</p>
          </div>
          <Button
            asChild
            variant="outline"
            className="h-12 bg-white px-5 text-base"
          >
            <a
              href={`tel:${business.phone}`}
              aria-label={`Ligar para ${business.name}`}
            >
              <Phone />
              Ligar
            </a>
          </Button>
        </li>
      ))}
    </ul>
  );
}
