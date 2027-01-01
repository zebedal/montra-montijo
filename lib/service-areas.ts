import { TERRA } from "@/lib/terra";

export const SERVICE_AREAS = TERRA.serviceAreas;

export const SERVICE_AREA_SLUGS = SERVICE_AREAS.map((area) => area.slug) as [
  string,
  ...string[]
];

export type ServiceAreaSlug = (typeof SERVICE_AREAS)[number]["slug"];
