import assert from "node:assert/strict";
import test from "node:test";

import { appInterestSchema, saveAppInterest } from "../lib/app-interest";

type Contacts = Parameters<typeof saveAppInterest>[0];

/** Um Resend a fingir: `failing` diz que pedidos dão erro. */
function fakeContacts(failing: string[] = []) {
  const calls: [string, unknown][] = [];
  const reply = (name: string) => async (payload: unknown) => {
    calls.push([name, payload]);
    return failing.includes(name)
      ? { data: null, error: { name: "erro", message: name } }
      : { data: { id: "1" }, error: null };
  };

  return {
    calls,
    contacts: {
      create: reply("create"),
      update: reply("update"),
      segments: { add: reply("add") }
    } as unknown as Contacts
  };
}

const email = "ana@example.com";

test("o email é limpo e validado", () => {
  assert.deepEqual(appInterestSchema.parse({ email: " Ana@Example.com " }), {
    email,
    wantsToTest: false
  });
  assert.equal(appInterestSchema.safeParse({ email: "ana" }).success, false);
  assert.equal(appInterestSchema.safeParse(null).success, false);
});

test("guarda o contacto na lista da app", async () => {
  const { calls, contacts } = fakeContacts();
  await saveAppInterest(contacts, "lista", { email, wantsToTest: false });

  assert.deepEqual(calls, [
    ["create", { email, segments: [{ id: "lista" }], properties: undefined }]
  ]);
});

test("quem já é contacto entra na lista, com a escolha de experimentar", async () => {
  const { calls, contacts } = fakeContacts(["create"]);
  await saveAppInterest(contacts, "lista", { email, wantsToTest: true });

  assert.deepEqual(calls.slice(1), [
    ["add", { email, segmentId: "lista" }],
    ["update", { email, properties: { app_testar_android: "sim" } }]
  ]);
});

test("dá erro se não ficar guardado, sem pôr o email nos registos", async () => {
  const { contacts } = fakeContacts(["create", "add"]);

  await assert.rejects(
    saveAppInterest(contacts, "lista", { email, wantsToTest: false }),
    (error: Error) => !error.message.includes(email)
  );
});
