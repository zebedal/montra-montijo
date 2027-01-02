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
      segments: { add: reply("add") }
    } as unknown as Contacts
  };
}

const email = "ana@example.com";

test("o email é limpo e validado", () => {
  assert.deepEqual(appInterestSchema.parse({ email: " Ana@Example.com " }), {
    email
  });
  assert.equal(appInterestSchema.safeParse({ email: "ana" }).success, false);
  assert.equal(appInterestSchema.safeParse(null).success, false);
});

test("guarda o contacto na lista da app", async () => {
  const { calls, contacts } = fakeContacts();
  await saveAppInterest(contacts, "lista", email);

  assert.deepEqual(calls, [
    ["create", { email, segments: [{ id: "lista" }] }]
  ]);
});

test("quem já é contacto entra na lista, sem erro", async () => {
  const { calls, contacts } = fakeContacts(["create"]);
  await saveAppInterest(contacts, "lista", email);

  assert.deepEqual(calls.slice(1), [
    ["add", { email, segmentId: "lista" }]
  ]);
});

test("dá erro se não ficar guardado, sem pôr o email nos registos", async () => {
  const { contacts } = fakeContacts(["create", "add"]);

  await assert.rejects(
    saveAppInterest(contacts, "lista", email),
    (error: Error) => !error.message.includes(email)
  );
});
