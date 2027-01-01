"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Store,
  X
} from "lucide-react";

import { BusinessPlanBadge } from "@/components/business/BusinessPlanBadge";
import { Button } from "@/components/ui/button";
import { getBusinessOpeningStatus } from "@/lib/business-opening-status";
import { categoryIcons } from "@/lib/category-icons";
import {
  formatDistance,
  isNearAnyBusiness,
  MONTIJO_CENTER,
  searchNearby,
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
  | "locating"
  | "located"
  | "moved"
  | "outside"
  | "denied"
  | "unavailable";

const statusMessages: Record<LocationStatus, string> = {
  locating:
    "A procurar a sua localização, que não fica guardada. Até lá, as distâncias contam a partir do centro do Montijo.",
  located:
    "Distâncias em linha reta, a partir de onde está. O pin azul não está no sítio certo? Arraste-o.",
  moved: "Distâncias em linha reta, a partir do pin azul.",
  outside:
    "Está longe do Montijo, por isso as distâncias contam a partir do centro da cidade.",
  denied:
    "Sem a sua localização, as distâncias contam a partir do centro do Montijo. Permita o acesso nas definições do browser ou arraste o pin azul para o sítio onde está.",
  unavailable:
    "Não conseguimos saber onde está. Arraste o pin azul para o sítio certo."
};

function getOriginLabel(status: LocationStatus) {
  if (status === "located") return "Está aqui";
  if (status === "moved") return "Ponto de partida";
  return "Centro do Montijo";
}

type Option = { name: string; slug: string };

/**
 * No telemóvel mostra só as primeiras opções e um botão para as restantes, em
 * vez de uma linha que se arrasta: ninguém adivinhava que havia mais.
 */
function ChipGroup({
  label,
  options,
  activeSlugs,
  onToggle,
  initialCount,
  small = false,
  className
}: {
  label: string;
  options: Option[];
  activeSlugs: string[];
  onToggle: (slug: string) => void;
  initialCount: number;
  small?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const isShown = (option: Option, index: number) =>
    expanded || index < initialCount || activeSlugs.includes(option.slug);
  const hiddenCount = options.filter(
    (option, index) => !isShown(option, index)
  ).length;
  const chip = cn(
    "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none sm:gap-2 sm:px-4",
    small && "h-10 sm:px-3.5"
  );

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {options.map((option, index) => {
        const Icon = categoryIcons[option.slug];
        const active = activeSlugs.includes(option.slug);

        return (
          <button
            key={option.slug}
            type="button"
            aria-pressed={active}
            onClick={() => {
              onToggle(option.slug);
              if (!small) setExpanded(false);
            }}
            className={cn(
              chip,
              !active &&
                "border-border bg-white text-brand-ink hover:bg-brand-mint-light",
              active &&
                (small
                  ? "border-brand-primary bg-brand-mint text-brand-forest"
                  : "border-brand-forest bg-brand-forest text-white"),
              !isShown(option, index) && "max-sm:hidden"
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {option.name}
            {active && <X className="size-4" aria-hidden />}
          </button>
        );
      })}

      {(hiddenCount > 0 || (expanded && options.length > initialCount)) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
          className={cn(
            chip,
            "border-transparent bg-brand-mint text-brand-primary sm:hidden"
          )}
        >
          {expanded ? "Mostrar menos" : `Mais ${hiddenCount}`}
          <ChevronDown
            aria-hidden
            className={cn("size-4", expanded && "rotate-180")}
          />
        </button>
      )}
    </div>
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
  const [status, setStatus] = useState<LocationStatus>("locating");
  const [origin, setOrigin] = useState<Coordinates>(MONTIJO_CENTER);
  // Só conta a resposta ao último pedido, e nenhuma depois de mover o pin.
  const locationRequest = useRef(0);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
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
        searchNearby(businesses, deferredQuery).filter(
          ({ sector, category }) =>
            (!sectorSlug || sector.slug === sectorSlug) &&
            (categorySlugs.length === 0 || categorySlugs.includes(category.slug))
        ),
        origin
      ),
    [businesses, deferredQuery, sectorSlug, categorySlugs, origin]
  );

  const selected = results.find(({ id }) => id === selectedId) ?? null;

  function requestLocation() {
    const request = ++locationRequest.current;

    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;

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
        if (request !== locationRequest.current) return;

        setOrigin(MONTIJO_CENTER);
        setStatus(
          error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"
        );
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }
    );
  }

  // Quem abre "Perto de mim" já disse o que quer: pede-se logo a localização.
  useEffect(() => {
    requestLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetResults() {
    setSelectedId(null);
    setVisibleCount(RESULTS_STEP);
  }

  function selectSector(slug: string | null) {
    setSectorSlug(slug);
    setCategorySlugs([]);
    setQuery("");
    resetResults();
  }

  // A pesquisa procura em tudo: um setor escolhido antes esconderia resultados.
  function search(value: string) {
    setQuery(value);
    setSectorSlug(null);
    setCategorySlugs([]);
    resetResults();
  }

  function moveOrigin(position: Coordinates) {
    locationRequest.current += 1;
    setOrigin(position);
    setStatus("moved");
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

  return (
    <>
      <p role="status" className="mt-2 text-sm text-muted-foreground">
        {statusMessages[status]}
      </p>

      <div role="search" className="relative mt-4 max-w-xl">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => search(event.target.value)}
          placeholder="Farmácia, café, nome ou rua"
          aria-label="Pesquisar negócios no mapa"
          enterKeyHint="search"
          autoComplete="off"
          className="h-12 w-full rounded-full border bg-white pr-12 pl-12 text-base text-brand-ink outline-none placeholder:text-muted-foreground focus-visible:border-brand-primary focus-visible:ring-3 focus-visible:ring-brand-primary/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Limpar pesquisa"
            onClick={() => search("")}
            className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <ChipGroup
        label="Setores"
        options={sectors}
        activeSlugs={sectorSlug ? [sectorSlug] : []}
        // Voltar a carregar no setor escolhido mostra tudo outra vez.
        onToggle={(slug) => selectSector(slug === sectorSlug ? null : slug)}
        initialCount={3}
        className="mt-3"
      />

      {categories.length > 1 && (
        <ChipGroup
          key={sectorSlug}
          small
          label="Categorias. Pode escolher várias."
          options={categories}
          activeSlugs={categorySlugs}
          onToggle={toggleCategory}
          initialCount={4}
          className="mt-3 border-t pt-3"
        />
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section
          aria-label="Mapa"
          className="relative isolate h-[46svh] min-h-80 overflow-hidden rounded-2xl border bg-muted lg:sticky lg:top-24 lg:h-[calc(100svh-8rem)]"
        >
          <NearbyMap
            businesses={results}
            origin={origin}
            originLabel={getOriginLabel(status)}
            onMoveOrigin={moveOrigin}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          <button
            type="button"
            aria-label="Usar a minha localização"
            title="Usar a minha localização"
            disabled={status === "locating"}
            onClick={() => {
              setStatus("locating");
              requestLocation();
            }}
            className="absolute top-3 left-3 z-[1000] flex size-11 cursor-pointer items-center justify-center rounded-full border bg-white text-blue-600 shadow-md hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            {status === "locating" ? (
              <Loader2 className="size-5 animate-spin" aria-hidden />
            ) : (
              <LocateFixed className="size-5" aria-hidden />
            )}
          </button>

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
            {results.length === 0
              ? "Nenhum negócio encontrado"
              : results.length === 1
                ? "1 negócio"
                : `${results.length} negócios, do mais perto ao mais longe`}
          </h2>

          {results.length === 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              Experimente outra palavra ou{" "}
              <Link
                href={`/search?q=${encodeURIComponent(query)}`}
                className="font-medium text-brand-primary underline underline-offset-4"
              >
                pesquise em todo o diretório
              </Link>
              , que inclui negócios sem morada no mapa.
            </p>
          )}

          <ul className="mt-3 divide-y empty:hidden overflow-hidden rounded-2xl border bg-white">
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
