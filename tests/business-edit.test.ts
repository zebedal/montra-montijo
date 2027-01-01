import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import type { BusinessFormData } from "../lib/schemas/businessFormSchema";
import {
  addUser,
  db,
  loadModule,
  reset,
  signIn,
  silenceLogs
} from "./helpers/server";

const { updateMyBusiness } = loadModule<
  typeof import("../lib/queries/updateMyBusiness")
>("lib/queries/updateMyBusiness.ts");

const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

/** Cada tabela de detalhes e a coluna que identifica as suas linhas. */
const DETAILS = {
  business_hours: "open_time",
  business_faqs: "question",
  business_services: "name",
  business_specialties: "specialty_id",
  business_service_areas: "area_slug"
} as const;

silenceLogs();

beforeEach(() => {
  reset();
  addUser(OWNER, "dono@exemplo.pt");
  addUser(OTHER, "outra@exemplo.pt");
  signIn(OWNER);

  for (const [id, user_id] of [
    ["loja", OWNER],
    ["vizinha", OTHER]
  ]) {
    db.add("businesses", { id, user_id, name: "Antiga", slug: id });
    db.add(
      "business_hours",
      ...["09:00", "14:00"].map((open_time, period_order) => ({
        id: `${id}-hora-${period_order}`,
        business_id: id,
        day: "monday",
        open_time,
        period_order
      }))
    );
    db.add(
      "business_faqs",
      ...["Têm estacionamento?", "Aceitam cartão?"].map(
        (question, position) => ({
          id: `${id}-pergunta-${position}`,
          business_id: id,
          question,
          position
        })
      )
    );
    db.add("business_services", {
      id: `${id}-servico`,
      business_id: id,
      name: "Corte",
      position: 0
    });
    db.add(
      "business_specialties",
      ...["a", "b", "c", "d"].map((specialty_id) => ({
        business_id: id,
        specialty_id
      }))
    );
    db.add("business_service_areas", {
      business_id: id,
      area_slug: "montijo"
    });
  }
});

function form(changes: Partial<BusinessFormData> = {}): BusinessFormData {
  return {
    name: "Loja Nova",
    category_id: "categoria",
    specialtyIds: ["a", "b", "c", "e"],
    description: "Uma descrição com mais de vinte letras.",
    phone: "210000000",
    allowWhatsApp: false,
    hasPhysicalAddress: false,
    street: "",
    number: "",
    postalCode: "",
    city: "Montijo" as BusinessFormData["city"],
    servesAtCustomerLocation: true,
    serviceAreas: ["alcochete"] as BusinessFormData["serviceAreas"],
    images: [],
    faqs: [{ question: "Abrem ao domingo?", answer: "Sim, de manhã." }],
    services: [
      { name: "Barba", description: "", priceType: "from", price: "7,50" },
      { name: "Corte", description: "", priceType: "quote", price: "" }
    ],
    is24Hours: false,
    openingHours: [
      {
        day: "monday",
        closed: false,
        periods: [{ open: "10:00", close: "18:00" }]
      },
      { day: "sunday", closed: true, periods: [] }
    ],
    ...changes
  };
}

function details(table: keyof typeof DETAILS, businessId = "loja") {
  return db
    .rows(table)
    .filter((row) => row.business_id === businessId)
    .map((row) => row[DETAILS[table]]);
}

function allDetails(businessId = "loja") {
  return (Object.keys(DETAILS) as (keyof typeof DETAILS)[]).map((table) => [
    table,
    details(table, businessId)
  ]);
}

test("guardar troca os detalhes antigos pelos novos", async () => {
  const neighbour = allDetails("vizinha");
  const saved = await updateMyBusiness("loja", form());

  assert.equal(saved?.name, "Loja Nova");
  assert.deepEqual(Object.fromEntries(allDetails()), {
    business_hours: ["10:00", null],
    business_faqs: ["Abrem ao domingo?"],
    business_services: ["Barba", "Corte"],
    business_specialties: ["a", "b", "c", "e"],
    business_service_areas: ["alcochete"]
  });
  assert.equal(
    db.rows("business_services").find(({ name }) => name === "Barba")?.price,
    7.5
  );
  assert.deepEqual(allDetails("vizinha"), neighbour);
});

test("guardar duas vezes sem mudar nada não repete nem apaga nada", async () => {
  await updateMyBusiness("loja", form());
  const first = allDetails();

  assert.ok(await updateMyBusiness("loja", form()));
  assert.deepEqual(allDetails(), first);
});

test("o dono pode esvaziar os detalhes", async () => {
  await updateMyBusiness(
    "loja",
    form({
      specialtyIds: [],
      faqs: [],
      services: [],
      is24Hours: true,
      servesAtCustomerLocation: false
    })
  );

  assert.ok(allDetails().every(([, values]) => values.length === 0));
});

for (const table of [
  "business_hours",
  "business_faqs",
  "business_services"
] as const) {
  for (const method of ["POST", "DELETE"] as const) {
    test(`uma falha em ${table} (${method}) não apaga o que lá estava`, async () => {
      const before = details(table);
      db.failNext(method, table);

      assert.equal(await updateMyBusiness("loja", form()), null);
      assert.ok(details(table).length >= before.length);
      if (method === "POST") assert.deepEqual(details(table), before);

      // Voltar a guardar deixa tudo certo.
      assert.ok(await updateMyBusiness("loja", form()));
      assert.equal(details("business_hours").length, 2);
      assert.deepEqual(details("business_faqs"), ["Abrem ao domingo?"]);
      assert.deepEqual(details("business_services"), ["Barba", "Corte"]);
    });
  }
}

test("uma falha nas especialidades mantém as que não mudaram", async () => {
  db.failNext("POST", "business_specialties");

  assert.equal(await updateMyBusiness("loja", form()), null);
  assert.deepEqual(details("business_specialties"), ["a", "b", "c"]);
});

test("ninguém edita o negócio de outra pessoa", async () => {
  const before = allDetails("vizinha");

  assert.equal(await updateMyBusiness("vizinha", form()), null);
  assert.deepEqual(allDetails("vizinha"), before);
});
