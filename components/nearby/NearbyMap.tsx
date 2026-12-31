"use client";

import { useEffect, useMemo } from "react";
import { divIcon, latLngBounds, type Marker as LeafletMarker } from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl
} from "react-leaflet";

import { MapResizeHandler } from "@/components/business/MapResizeHandler";
import {
  formatDistance,
  type Coordinates,
  type NearbyResult
} from "@/lib/nearby";

/** Negócios que têm de caber no mapa ao abrir ou ao mudar a escolha. */
const BUSINESSES_IN_VIEW = 6;

type Props = {
  businesses: NearbyResult[];
  origin: Coordinates;
  originLabel: string;
  onMoveOrigin: (position: Coordinates) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

function createDot(size: number, color: string) {
  // A área de toque é sempre de 36 px, mesmo com um ponto mais pequeno.
  return divIcon({
    className: "",
    html: `<span style="display:flex;width:36px;height:36px;align-items:center;justify-content:center"><span style="width:${size}px;height:${size}px;border-radius:999px;border:3px solid white;background:${color};box-shadow:0 2px 6px rgba(0,0,0,.35)"></span></span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18]
  });
}

/** Pin azul, diferente dos pontos dos negócios, com a legenda por baixo. */
function createOriginIcon(label: string) {
  return divIcon({
    className: "",
    html: `<span style="position:relative;display:block;width:40px;height:50px;cursor:grab">
      <svg width="40" height="50" viewBox="0 0 40 50" style="filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))" aria-hidden="true">
        <path d="M20 48C20 48 37 31 37 19A17 17 0 1 0 3 19C3 31 20 48 20 48Z" fill="#2563eb" stroke="white" stroke-width="3"/>
        <circle cx="20" cy="15" r="4.5" fill="white"/>
        <path d="M11.5 27a8.5 7 0 0 1 17 0Z" fill="white"/>
      </svg>
      <span style="position:absolute;top:52px;left:50%;transform:translateX(-50%);white-space:nowrap;border-radius:999px;background:#2563eb;color:white;font:600 12px/1 var(--font-inter),sans-serif;padding:5px 9px;box-shadow:0 2px 6px rgba(0,0,0,.3)">${label}</span>
    </span>`,
    iconSize: [40, 50],
    iconAnchor: [20, 48]
  });
}

/** No telemóvel não há rato: o toque abre logo a ficha do negócio. */
const canHover =
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const businessIcon = createDot(20, "var(--color-brand-primary)");
const selectedIcon = createDot(32, "var(--color-brand-terracotta)");

function MapView({
  businesses,
  origin,
  selectedId,
  onSelect
}: Pick<Props, "businesses" | "origin" | "selectedId" | "onSelect">) {
  const map = useMap();

  useMapEvents({ click: () => onSelect(null) });

  useEffect(() => {
    // Uma pesquisa sem resultados não tira o mapa do sítio.
    if (businesses.length === 0) return;

    const bounds = latLngBounds([[origin.latitude, origin.longitude]]);

    for (const business of businesses.slice(0, BUSINESSES_IN_VIEW)) {
      bounds.extend([business.latitude, business.longitude]);
    }

    map.fitBounds(bounds, { paddingTopLeft: [36, 60],
      paddingBottomRight: [36, 40],
      maxZoom: 17
    });
  }, [map, businesses, origin]);

  // A ficha do negócio abre por cima do fundo do mapa: não pode tapar o ponto.
  useEffect(() => {
    const selected = businesses.find(({ id }) => id === selectedId);
    if (!selected) return;

    map.panInside([selected.latitude, selected.longitude], {
      paddingTopLeft: [30, 30],
      paddingBottomRight: [60, 240]
    });
  }, [map, businesses, selectedId]);

  return null;
}

export function NearbyMap({
  businesses,
  origin,
  originLabel,
  onMoveOrigin,
  selectedId,
  onSelect
}: Props) {
  const originIcon = useMemo(() => createOriginIcon(originLabel), [originLabel]);

  return (
    <MapContainer
      center={[origin.latitude, origin.longitude]}
      zoom={15}
      minZoom={9}
      maxZoom={19}
      zoomControl={false}
      scrollWheelZoom={false}
      className="h-full w-full bg-muted"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ZoomControl
        position="topright"
        zoomInTitle="Aproximar"
        zoomOutTitle="Afastar"
      />
      <MapResizeHandler />
      <MapView
        businesses={businesses}
        origin={origin}
        selectedId={selectedId}
        onSelect={onSelect}
      />

      <Marker
        position={[origin.latitude, origin.longitude]}
        icon={originIcon}
        zIndexOffset={500}
        alt={`${originLabel}. Arraste para mudar o ponto de partida.`}
        draggable
        eventHandlers={{
          dragend: (event) => {
            const { lat, lng } = (event.target as LeafletMarker).getLatLng();
            onMoveOrigin({ latitude: lat, longitude: lng });
          }
        }}
      />

      {businesses.map((business) => (
        <Marker
          key={business.id}
          position={[business.latitude, business.longitude]}
          icon={business.id === selectedId ? selectedIcon : businessIcon}
          zIndexOffset={business.id === selectedId ? 1000 : 0}
          alt={business.name}
          eventHandlers={{ click: () => onSelect(business.id) }}
        >
          {canHover && (
            <Tooltip direction="top" offset={[0, -14]} opacity={1}>
              <strong className="block text-sm text-brand-ink">
                {business.name}
              </strong>
              <span className="text-xs text-muted-foreground">
                {business.category.name} · {formatDistance(business.distance)}
              </span>
            </Tooltip>
          )}
        </Marker>
      ))}
    </MapContainer>
  );
}
