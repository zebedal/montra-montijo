import assert from "node:assert/strict";
import test from "node:test";

import nextConfig from "../next.config";
import { isNearbyMapEnabled } from "../lib/feature-flags";
import {
  belongsOnNearbyMap,
  formatDistance,
  getDistance,
  hasValidCoordinates,
  isNearAnyBusiness,
  MONTIJO_CENTER,
  searchNearby,
  sortByDistance
} from "../lib/nearby";

const at = (latitude: number, longitude: number) => ({ latitude, longitude });

test("o mapa fica escondido no site público, salvo se for ligado à mão", () => {
  assert.equal(isNearbyMapEnabled({ VERCEL_ENV: "production" }), false);
  assert.equal(isNearbyMapEnabled({ NODE_ENV: "production" }), false);
  assert.equal(
    isNearbyMapEnabled({ VERCEL_ENV: "preview", NODE_ENV: "production" }),
    true
  );
  assert.equal(
    isNearbyMapEnabled({ VERCEL_ENV: "production", NEARBY_MAP_ENABLED: "true" }),
    true
  );
  assert.equal(
    isNearbyMapEnabled({ VERCEL_ENV: "preview", NEARBY_MAP_ENABLED: "false" }),
    false
  );
});

test("a distância é calculada em metros", () => {
  assert.equal(getDistance(MONTIJO_CENTER, MONTIJO_CENTER), 0);
  // Um grau de latitude tem cerca de 111,2 km.
  assert.ok(Math.abs(getDistance(at(38, -9), at(39, -9)) - 111_195) < 10);
});

test("a distância lê-se em metros até 1 km e depois em quilómetros", () => {
  assert.equal(formatDistance(2), "10 m");
  assert.equal(formatDistance(347), "350 m");
  assert.equal(formatDistance(996), "1,0 km");
  assert.equal(formatDistance(1240), "1,2 km");
});

test("o mais perto vem primeiro e o plano só desempata", () => {
  const near = { ...at(38.7064, -8.9738), name: "Perto", plan: "free" as const };
  const far = { ...at(38.71, -8.9738), name: "A", plan: "free" as const };
  const farPaid = { ...far, name: "Z", plan: "premium" as const };

  assert.deepEqual(
    sortByDistance([far, farPaid, near], MONTIJO_CENTER).map(({ name }) => name),
    ["Perto", "Z", "A"]
  );
});

test("Lisboa conta como longe e Pegões, na outra parte do concelho, não", () => {
  const businesses = [MONTIJO_CENTER, at(38.683, -8.6076)];

  assert.equal(isNearAnyBusiness(at(38.7139, -9.1394), businesses), false);
  assert.equal(isNearAnyBusiness(at(38.6697, -8.6447), businesses), true);
});

test("ficam de fora serviços ao domicílio e coordenadas em falta", () => {
  assert.equal(belongsOnNearbyMap("limpezas"), false);
  assert.equal(belongsOnNearbyMap("farmacias"), true);
  assert.equal(hasValidCoordinates({ latitude: null, longitude: -8 }), false);
  assert.equal(hasValidCoordinates(at(38.7, -8.97)), true);
});

test("os cabeçalhos de segurança deixam o site pedir a localização", async () => {
  const rules = await nextConfig.headers?.();
  const policies = (rules ?? [])
    .flatMap(({ headers }) => headers)
    .filter(({ key }) => key === "Permissions-Policy");

  assert.ok(policies.length > 0);
  for (const { value } of policies) assert.match(value, /geolocation=\(self\)/);
});

test("a pesquisa ignora acentos e plurais e procura por nome, tipo e rua", () => {
  const item = (name: string, keywords: string, description = "") => ({
    name,
    keywords: `${name} ${keywords}`,
    description
  });
  const businesses = [
    item("Farmácia União", "Farmácias medicamentos Rua Almirante Reis"),
    item("Navalha", "Barbearias barbeiro Rua Serpa Pinto"),
    item("O Canto", "Bares bar Praça da República", "Petiscos junto à farmácia"),
    item("Forno", "Restaurantes pizzaria", "Também há sushi")
  ];
  const find = (query: string) =>
    searchNearby(businesses, query).map(({ name }) => name);

  assert.equal(find("").length, 4);
  assert.deepEqual(find("farmacias"), ["Farmácia União"]);
  assert.deepEqual(find("far"), ["Farmácia União"]);
  assert.deepEqual(find("bar"), ["O Canto"]);
  assert.deepEqual(find("barb"), ["Navalha"]);
  assert.deepEqual(find("pizza"), ["Forno"]);
  assert.deepEqual(find("sushi"), ["Forno"]);
  assert.deepEqual(find("barbeiro na serpa pinto"), ["Navalha"]);
  assert.deepEqual(find("dentista"), []);
  assert.deepEqual(find("!!"), []);
});
