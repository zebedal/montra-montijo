"use client";

import { useEffect } from "react";
import { divIcon, latLngBounds } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
  ZoomControl
} from "react-leaflet";

import { MapResizeHandler } from "@/components/business/MapResizeHandler";
import type { Coordinates, NearbyResult } from "@/lib/nearby";

/** Negócios que têm de caber no mapa ao abrir ou ao mudar a escolha. */
const BUSINESSES_IN_VIEW = 6;

type Props = {
  businesses: NearbyResult[];
  origin: Coordinates;
  showUser: boolean;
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

const businessIcon = createDot(20, "var(--color-brand-primary)");
const selectedIcon = createDot(32, "var(--color-brand-terracotta)");

function MapView({
  businesses,
  origin,
  selectedId,
  onSelect
}: Omit<Props, "showUser">) {
  const map = useMap();

  useMapEvents({ click: () => onSelect(null) });

  useEffect(() => {
    const bounds = latLngBounds([[origin.latitude, origin.longitude]]);

    for (const business of businesses.slice(0, BUSINESSES_IN_VIEW)) {
      bounds.extend([business.latitude, business.longitude]);
    }

    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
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
  showUser,
  selectedId,
  onSelect
}: Props) {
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

      {showUser && (
        <CircleMarker
          center={[origin.latitude, origin.longitude]}
          radius={9}
          interactive={false}
          pathOptions={{
            color: "#ffffff",
            weight: 3,
            fillColor: "#2563eb",
            fillOpacity: 1
          }}
        />
      )}

      {businesses.map((business) => (
        <Marker
          key={business.id}
          position={[business.latitude, business.longitude]}
          icon={business.id === selectedId ? selectedIcon : businessIcon}
          zIndexOffset={business.id === selectedId ? 1000 : 0}
          title={business.name}
          alt={business.name}
          eventHandlers={{ click: () => onSelect(business.id) }}
        />
      ))}
    </MapContainer>
  );
}
