import assert from "node:assert/strict";
import test from "node:test";

import {
  BUSINESS_LOCALITIES,
  getBusinessLocality
} from "../lib/business-localities";
import { getLocalTitle } from "../lib/local-title";
import {
  getNeighbourByLocality,
  getNeighbourInQuery,
  NEIGHBOURS
} from "../lib/neighbours";
import { TERRA } from "../lib/terra";

test("os concelhos vizinhos são coerentes com o resto dos dados da terra", () => {
  for (const { slug, localities } of NEIGHBOURS) {
    assert.ok(TERRA.serviceAreas.some((area) => area.slug === slug));
    assert.ok(localities.length > 0);
  }
  assert.equal(new Set(BUSINESS_LOCALITIES).size, BUSINESS_LOCALITIES.length);
  assert.equal(BUSINESS_LOCALITIES[0], TERRA.name);
});

test("um negócio de um concelho vizinho mantém a localidade e o título de lá", () => {
  for (const neighbour of NEIGHBOURS) {
    for (const locality of neighbour.localities) {
      assert.equal(getBusinessLocality(locality), locality);
      assert.equal(getLocalTitle("Café Sol", locality), `Café Sol ${neighbour.in}`);
    }
    assert.equal(
      getLocalTitle(`Café ${neighbour.name}`, neighbour.localities[0]),
      `Café ${neighbour.name}`
    );
  }
  assert.equal(getLocalTitle("Café Sol", TERRA.name), `Café Sol ${TERRA.in}`);
  assert.equal(getNeighbourByLocality(TERRA.name), undefined);
});

test("a pesquisa reconhece o concelho vizinho", () => {
  for (const neighbour of NEIGHBOURS) {
    assert.equal(
      getNeighbourInQuery(`cabeleireiro ${neighbour.in.toUpperCase()}`),
      neighbour
    );
  }
  assert.equal(getNeighbourInQuery(`cabeleireiro ${TERRA.in}`), undefined);
});
