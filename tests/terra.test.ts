import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { TERRA } from "../lib/terra";

/** Imagens do Montijo numa funcionalidade ainda escondida. */
const TOWN_FILES = ["components/service-requests/RequestHero.tsx"];

test("o nome e as imagens da terra só estão em terra/", () => {
  const files = ["app", "components", "lib"]
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map(
        (file) => `${folder}/${file}`
      )
    )
    .filter((file) => /\.tsx?$/.test(file) && !TOWN_FILES.includes(file))
    .concat("next.config.ts", "scripts/social/render-images.mjs");

  assert.ok(files.length > 200);
  assert.deepEqual(
    files.filter((file) =>
      readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .match(/montijo/i)
    ),
    [],
    "O que é da terra fica em terra/: ver docs/outras-montras.md."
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
