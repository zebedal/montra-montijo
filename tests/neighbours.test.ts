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
import {
  getBusinessesHref,
  getLocalityFilter,
  servingFromOutside
} from "../lib/locality-filter";
import { keepInNeighbour, splitNeighbourQuery } from "../lib/search-query";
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

test("a pesquisa separa o que se procura do concelho vizinho", () => {
  for (const neighbour of NEIGHBOURS) {
    for (const place of [neighbour.in, ...neighbour.localities]) {
      assert.deepEqual(splitNeighbourQuery(`restaurantes ${place}`), {
        neighbour,
        rest: "restaurantes"
      });
      assert.equal(splitNeighbourQuery(place).rest, "");
    }

    const rows = [
      { id: "fora", city: TERRA.name },
      { id: "serve", city: null },
      { id: "la", city: neighbour.localities[0] }
    ];
    assert.deepEqual(
      keepInNeighbour(rows, neighbour, new Set(["serve"])).map(({ id }) => id),
      ["la", "serve"]
    );
  }
  assert.deepEqual(splitNeighbourQuery(`café ${TERRA.in}`), {
    rest: `café ${TERRA.in}`
  });
});

test("o filtro por localidade mantém-se ao mudar de página", () => {
  assert.equal(getBusinessesHref({}), "/negocios#negocios");
  for (const { slug } of NEIGHBOURS) {
    assert.equal(getLocalityFilter(slug)?.slug, slug);
    assert.equal(
      getBusinessesHref({ page: 2, local: slug }),
      `/negocios?local=${slug}&page=2#negocios`
    );
  }
  assert.equal(getLocalityFilter("outra"), undefined);
});

test("quem presta serviços no concelho não inclui quem tem lá morada", () => {
  assert.equal(
    servingFromOutside(["a", "b"], ["Vila", "Vila Nova"]),
    'and(id.in.(a,b),or(city.is.null,city.not.in.("Vila","Vila Nova")))'
  );
});
