import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import test from "node:test";

import {
  getOpenLicensePhoto,
  OPEN_LICENSE_PHOTO_SLUGS
} from "../lib/open-license-photos";

test("cada fotografia aberta tem ficheiro, autor, licença e origem", () => {
  for (const slug of OPEN_LICENSE_PHOTO_SLUGS) {
    const photo = getOpenLicensePhoto(slug);

    assert.ok(photo);
    assert.ok(existsSync(`public${photo.src}`), photo.src);
    assert.match(
      photo.sourceUrl,
      /pKey=\d+&focus=photo$|^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+\.jpg$/
    );
    assert.ok(photo.sourceName && photo.takenIn);
    assert.ok(photo.author && photo.authorUrl);
    assert.ok(photo.license && photo.licenseUrl);
  }
});

test("não há fotografias na pasta sem crédito associado", () => {
  assert.deepEqual(
    readdirSync("public/images/fotografias-abertas").sort(),
    OPEN_LICENSE_PHOTO_SLUGS.map((slug) => `${slug}.jpg`).sort()
  );
});

test("os outros negócios não recebem fotografia", () => {
  assert.equal(getOpenLicensePhoto("outro-negocio-montijo"), null);
  assert.equal(getOpenLicensePhoto("constructor"), null);
});
