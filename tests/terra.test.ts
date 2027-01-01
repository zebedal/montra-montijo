import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { TERRA } from "../lib/terra";

/** Dados e imagens do Montijo, que as outras montras não levam. */
const TOWN_FILES = [
  "app/api/cron/sync-montijo-events/route.ts",
  "app/eventos/[slug]/page.tsx",
  "app/layout.tsx",
  "app/negocios/page.tsx",
  "app/page.tsx",
  "components/WhyMontra.tsx",
  "components/service-requests/RequestHero.tsx",
  "lib/approved-listing-invitations.ts",
  "lib/montra-email.ts",
  "lib/open-license-photos.ts",
  "lib/resend/monthlyReportPreferences.ts",
  "lib/rss/event-rows.ts",
  "lib/rss/events.ts",
  "lib/site-url.ts",
  "lib/social/posts.ts",
  "lib/terra.ts"
];

test("o nome da terra vem de lib/terra.ts", () => {
  const files = ["app", "components", "lib"]
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map(
        (file) => `${folder}/${file}`
      )
    )
    .filter((file) => /\.tsx?$/.test(file) && !TOWN_FILES.includes(file))
    .concat("scripts/social/render-images.mjs");

  assert.ok(files.length > 200);
  assert.deepEqual(
    files.filter((file) =>
      readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .match(/montijo/i)
    ),
    [],
    "Usa TERRA em vez de escrever o nome da terra: ver docs/outras-montras.md."
  );
});

test("os dados da terra são coerentes", () => {
  assert.ok(TERRA.serviceAreas.some(({ slug }) => slug === TERRA.slug));
  assert.ok(TERRA.localities.some((name) => name === TERRA.name));

  const [west, north, east, south] = TERRA.geocodingViewbox
    .split(",")
    .map(Number);
  const { latitude, longitude } = TERRA.center;
  assert.ok(west < longitude && longitude < east);
  assert.ok(south < latitude && latitude < north);
});
