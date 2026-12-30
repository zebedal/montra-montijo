import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getBusinessLocality } from "../lib/business-localities";
import { buildBusinessUpdate } from "../lib/business-update";
import type { BusinessFormData } from "../lib/schemas/businessFormSchema";

const form: BusinessFormData = {
  name: " Café da Praça ",
  category_id: "categoria",
  specialtyIds: [],
  description: "Descrição válida com mais de vinte caracteres.",
  phone: "212345678 ",
  allowWhatsApp: true,
  whatsappPhone: " 912345678 ",
  email: "",
  website: "",
  facebook: " ",
  instagram: "",
  hasPhysicalAddress: true,
  street: "Praça da República",
  number: "",
  postalCode: "2870-000",
  city: "Montijo",
  servesAtCustomerLocation: false,
  serviceAreas: [],
  images: [],
  faqs: [],
  services: [],
  is24Hours: false,
  openingHours: []
};

test("mudar o nome do negócio não muda o endereço da página", () => {
  assert.equal("slug" in buildBusinessUpdate(form), false);
});

test("os campos vazios ficam a null e os textos sem espaços a mais", () => {
  const update = buildBusinessUpdate(form);

  assert.equal(update.name, "Café da Praça");
  assert.equal(update.phone, "212345678");
  assert.equal(update.whatsapp_phone, "912345678");
  assert.equal(update.email, null);
  assert.equal(update.website, null);
  assert.equal(update.facebook, null);
  assert.equal(update.number, null);
});

test("se a morada não for localizada, o mapa atual mantém-se", () => {
  const update = buildBusinessUpdate(form, { coordinates: undefined });

  assert.equal("latitude" in update, false);
  assert.equal("longitude" in update, false);
});

test("o mapa muda com a morada e desaparece quando ela é removida", () => {
  const coordinates = { latitude: 38.7, longitude: -8.97 };

  assert.equal(buildBusinessUpdate(form, { coordinates }).latitude, 38.7);
  assert.equal(
    buildBusinessUpdate(form, { coordinates: null }).latitude,
    null
  );

  const withoutAddress = buildBusinessUpdate(
    { ...form, hasPhysicalAddress: false },
    { coordinates: undefined }
  );
  assert.equal(withoutAddress.latitude, null);
  assert.equal(withoutAddress.street, null);
});

test("o logótipo só muda quando é indicado", () => {
  assert.equal("logo_url" in buildBusinessUpdate(form), false);
  assert.equal(buildBusinessUpdate(form, { logoPath: null }).logo_url, null);
});

test("a edição só usa colunas que a base de dados deixa o dono alterar", () => {
  const migration = readFileSync(
    "supabase/migrations/20261230124034_protect_business_plans_and_media.sql",
    "utf8"
  );
  const granted = migration
    .match(/grant update \(([^)]+)\) on public\.businesses/)?.[1]
    .split(",")
    .map((column) => column.trim());

  assert.ok(granted);
  const update = buildBusinessUpdate(form, {
    logoPath: "logo",
    coordinates: { latitude: 1, longitude: 1 }
  });
  assert.deepEqual(
    Object.keys(update).filter((column) => !granted.includes(column)),
    []
  );
});

test("a localidade antiga Atalaia não passa a Montijo ao editar", () => {
  assert.equal(
    getBusinessLocality("Atalaia"),
    "Atalaia e Alto Estanqueiro-Jardia"
  );
  assert.equal(getBusinessLocality("Canha"), "Canha");
  assert.equal(getBusinessLocality(null), "Montijo");
});
