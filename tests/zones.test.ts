import assert from "node:assert/strict";
import test from "node:test";

import { BUSINESS_LOCALITIES } from "../lib/business-localities";
import { getZone, getZoneByAddress, groupBySector, ZONES } from "../lib/zones";

test("as zonas são coerentes com os dados da terra", () => {
  assert.equal(new Set(ZONES.map(({ slug }) => slug)).size, ZONES.length);
  for (const zone of ZONES) {
    assert.equal(getZone(zone.slug), zone);
    assert.ok(zone.localities.some((name) => BUSINESS_LOCALITIES.includes(name)));
    assert.notEqual(zone.streets?.length, 0);
  }
  assert.equal(getZone("outra"), undefined);
});

test("a rua da morada diz a zona, mesmo abreviada ou sem acentos", () => {
  for (const zone of ZONES) {
    const city = zone.localities[0];
    if (!zone.streets) continue;
    for (const street of zone.streets) {
      const plain = street.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      for (const written of [
        street,
        plain.toUpperCase(),
        street.replace(/^Rua /, "R. ").replace(/^Avenida /, "Av. "),
        `${street}, loja 2`
      ]) {
        assert.equal(getZoneByAddress({ street: written, city }), zone);
      }
      assert.equal(getZoneByAddress({ street, city: "Outra" }), undefined);
      assert.equal(
        getZoneByAddress({ street: `${street}zinho`, city }),
        undefined
      );
    }
    assert.equal(getZoneByAddress({ street: null, city }), undefined);
  }
});

test("sem ruas, a zona é a localidade inteira", () => {
  for (const zone of ZONES.filter(({ streets }) => !streets)) {
    for (const city of zone.localities) {
      assert.equal(getZoneByAddress({ street: null, city }), zone);
      assert.equal(getZoneByAddress({ street: "Rua Nova", city }), zone);
    }
    assert.equal(getZoneByAddress({ street: "Rua Nova", city: null }), undefined);
  }
});

test("os setores maiores vêm primeiro e a ordem dentro mantém-se", () => {
  assert.deepEqual(
    groupBySector(["a1", "b1", "b2", "x"], (item) =>
      item === "x" ? undefined : item[0]
    ),
    [
      { name: "b", items: ["b1", "b2"] },
      { name: "a", items: ["a1"] },
      { name: "Outros negócios", items: ["x"] }
    ]
  );
});
