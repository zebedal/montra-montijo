"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Loader2, LocateFixed, MapPin, Navigation, Store, X } from "lucide-react";

import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";
import { Button } from "@/components/ui/button";
import { getBusinessOpeningStatus } from "@/lib/business-opening-status";
import { categoryIcons } from "@/lib/category-icons";
import {
  formatDistance,
  isNearAnyBusiness,
  MONTIJO_CENTER,
  sortByDistance,
  type Coordinates,
  type NearbyBusiness,
  type NearbyResult
} from "@/lib/nearby";
import { cn } from "@/lib/utils";

const RESULTS_STEP = 12;

const NearbyMap = dynamic(
  () => import("@/components/nearby/NearbyMap").then((module) => module.NearbyMap),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-muted" />
  }
);

type LocationStatus =
  | "idle"
  | "locating"
  | "located"
  | "outside"
  | "denied"
  | "unavailable";

const statusMessages: Record<LocationStatus, string> = {
  idle: "Distâncias a partir do centro do Montijo.",
  locating: "A procurar a sua localização…",
  located: "Distâncias a partir do local onde está, em linha reta.",
  outside:
    "Está longe do Montijo. Mostramos as distâncias a partir do centro da cidade.",
  denied:
    "O acesso à localização está bloqueado. Pode permiti-lo nas definições do browser. Até lá, as distâncias são a partir do centro do Montijo.",
  unavailable:
    "Não conseguimos saber onde está. As distâncias são a partir do centro do Montijo."
};

type Option = { name: string; slug: string };

function Chip({
  option,
  active,
  onClick,
  small = false
}: {
  option: Option;
  active: boolean;
  onClick: () => void;
  small?: boolean;
}) {
  const Icon = categoryIcons[option.slug];

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
        small && "h-10 px-3.5",
        active
          ? small
            ? "border-brand-primary bg-brand-mint text-brand-forest"
            : "border-brand-forest bg-brand-forest text-white"
          : "border-border bg-white text-brand-ink hover:bg-brand-mint-light"
      )}
    >
      {Icon && <Icon className="size-4" aria-hidden />}
      {option.name}
    </button>
  );
}

function OpeningStatus({ business }: { business: NearbyBusiness }) {
  if (business.is24Hours) {
    return <span className="font-medium text-brand-primary">Aberto 24 horas</span>;
  }

  // Sem horário preenchido não se afirma que está fechado.
  if (business.hours.length === 0) return null;

  const status = getBusinessOpeningStatus(business.hours);

  return (
    <span>
      <span
        className={cn(
          "font-medium",
          status.open ? "text-brand-primary" : "text-orange-700"
        )}
      >
        {status.open ? "Aberto" : "Fechado"}
      </span>
      {" · "}
      {status.message}
    </span>
  );
}

function BusinessSummary({ business }: { business: NearbyResult }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold leading-snug text-brand-ink">
          {business.name}
        </h3>
        <span className="shrink-0 text-sm font-semibold text-brand-primary">
          {formatDistance(business.distance)}
        </span>
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {business.category.name}
        {business.address && ` · ${business.address}`}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground empty:hidden">
        <BusinessPlanBadge plan={business.plan} />
        <OpeningStatus business={business} />
      </div>
    </>
  );
}

function getDirectionsUrl({ latitude, longitude }: Coordinates) {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function NearbyExplorer({ businesses }: { businesses: NearbyBusiness[] }) {
  const [status, setStatus] = useState<LocationStatus>("idle");
  const [origin, setOrigin] = useState<Coordinates>(MONTIJO_CENTER);
  const [sectorSlug, setSectorSlug] = useState<string | null>(null);
  const [categorySlugs, setCategorySlugs] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(RESULTS_STEP);

  const sectors = useMemo(
    () =>
      [...new Map(businesses.map(({ sector }) => [sector.slug, sector])).values()]
        .sort((a, b) => a.position - b.position),
    [businesses]
  );

  const categories = useMemo(() => {
    if (!sectorSlug) return [];

    const options = businesses
      .filter(({ sector }) => sector.slug === sectorSlug)
      .map(({ category }) => [category.slug, category] as const);

    return [...new Map(options).values()].sort((a, b) =>
      a.name.localeCompare(b.name, "pt-PT")
    );
  }, [businesses, sectorSlug]);

  const results = useMemo(
    () =>
      sortByDistance(
        businesses.filter(
          ({ sector, category }) =>
            (!sectorSlug || sector.slug === sectorSlug) &&
            (categorySlugs.length === 0 || categorySlugs.includes(category.slug))
        ),
        origin
      ),
    [businesses, sectorSlug, categorySlugs, origin]
  );

  const selected = results.find(({ id }) => id === selectedId) ?? null;

  function locate() {
    if (!navigator.geolocation) {
      setStatus("unavailable");
      return;
    }

    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Fica só na memória da página: não é guardada nem enviada à Montra.
        const position = {
          latitude: coords.latitude,
          longitude: coords.longitude
        };
        const isNear = isNearAnyBusiness(position, businesses);

        setOrigin(isNear ? position : MONTIJO_CENTER);
        setStatus(isNear ? "located" : "outside");
        setSelectedId(null);
      },
      (error) => {
        setOrigin(MONTIJO_CENTER);
        setStatus(
          error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"
        );
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }
    );
  }

  // Quem já autorizou antes não precisa de voltar a carregar no botão.
  useEffect(() => {
    let active = true;

    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => {
        if (active && permission.state === "granted") locate();
      })
      .catch(() => {});

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetResults() {
    setSelectedId(null);
    setVisibleCount(RESULTS_STEP);
  }

  function selectSector(slug: string | null) {
    setSectorSlug(slug);
    setCategorySlugs([]);
    resetResults();
  }

  function toggleCategory(slug: string) {
    setCategorySlugs((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug]
    );
    resetResults();
  }

  const chipRow =
    "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0";

  return (
    <>
      <div className="mt-3 sm:flex sm:items-center sm:gap-4">
        {status !== "located" && (
          <Button
            type="button"
            size="lg"
            onClick={locate}
            disabled={status === "locating"}
            className="h-12 w-full bg-brand-primary text-base text-white hover:bg-brand-forest sm:w-auto"
          >
            {status === "locating" ? (
              <Loader2 className="animate-spin" />
            ) : (
              <LocateFixed />
            )}
            Usar a minha localização
          </Button>
        )}
        <p
          role="status"
          className="mt-2 text-sm text-muted-foreground sm:mt-0"
        >
          {statusMessages[status]}
          {status === "idle" && " A sua localização não fica guardada."}
        </p>
      </div>

      <div role="group" aria-label="Setores" className={cn(chipRow, "mt-4")}>
        <Chip
          option={{ name: "Tudo", slug: "" }}
          active={!sectorSlug}
          onClick={() => selectSector(null)}
        />
        {sectors.map((sector) => (
          <Chip
            key={sector.slug}
            option={sector}
            active={sector.slug === sectorSlug}
            onClick={() => selectSector(sector.slug)}
          />
        ))}
      </div>

      {categories.length > 1 && (
        <div
          role="group"
          aria-label="Categorias. Pode escolher várias."
          className={cn(chipRow, "mt-1")}
        >
          {categories.map((category) => (
            <Chip
              key={category.slug}
              small
              option={category}
              active={categorySlugs.includes(category.slug)}
              onClick={() => toggleCategory(category.slug)}
            />
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section
          aria-label="Mapa"
          className="relative isolate h-[46svh] min-h-80 overflow-hidden rounded-2xl border bg-muted lg:sticky lg:top-24 lg:h-[calc(100svh-8rem)]"
        >
          <NearbyMap
            businesses={results}
            origin={origin}
            showUser={status === "located"}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          {selected && (
            <div className="absolute inset-x-3 bottom-6 z-[1000] rounded-2xl border bg-white p-4 shadow-xl sm:max-w-md">
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setSelectedId(null)}
                className="absolute -top-5 -right-2 flex size-9 cursor-pointer items-center justify-center rounded-full border bg-white text-brand-ink shadow-md"
              >
                <X className="size-4" />
              </button>
              <BusinessSummary business={selected} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button asChild className="bg-brand-primary text-white hover:bg-brand-forest">
                  <Link href={`/negocio/${selected.slug}`}>
                    <Store />
                    Ver página
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <a
                    href={getDirectionsUrl(selected)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation />
                    Como chegar
                  </a>
                </Button>
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="nearby-list">
          <h2 id="nearby-list" className="text-lg font-bold text-brand-ink">
            {results.length === 1
              ? "1 negócio"
              : `${results.length} negócios, do mais perto ao mais longe`}
          </h2>

          <ul className="mt-3 divide-y overflow-hidden rounded-2xl border bg-white">
            {results.slice(0, visibleCount).map((business) => {
              const Icon = categoryIcons[business.category.slug] ?? MapPin;

              return (
                <li key={business.id}>
                  <Link
                    href={`/negocio/${business.slug}`}
                    className="flex gap-3 p-4 transition-colors hover:bg-brand-mint-light focus-visible:bg-brand-mint-light focus-visible:outline-none"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <BusinessSummary business={business} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          {results.length > visibleCount && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="mt-4 w-full"
              onClick={() => setVisibleCount((count) => count + RESULTS_STEP)}
            >
              Ver mais
            </Button>
          )}
        </section>
      </div>
    </>
  );
}
