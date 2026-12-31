import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import {
  getMontraPage,
  publishToFacebook,
  publishToInstagram
} from "../lib/social/meta";

const page = {
  id: "pagina",
  access_token: "token-da-pagina",
  instagram_business_account: { id: "insta" }
};
const publication = {
  caption: "Primeira linha.\n\nResto",
  imageUrl: "https://www.montramontijo.pt/social/posts/teste.jpg"
};

/** Responde por ordem e guarda os pedidos, sem sair para a internet. */
function mockMeta(t: TestContext, responses: object[]) {
  const calls: string[] = [];

  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${new URL(url).pathname.split("/").slice(2).join("/")}`);
    const body = responses.shift() as { error?: object };
    return Response.json(body, { status: body.error ? 400 : 200 });
  });

  return calls;
}

test("publica no Facebook com a imagem", async (t) => {
  const calls = mockMeta(t, [{ data: [{ message: "Outra" }, {}] }, { id: "1" }]);

  assert.equal(await publishToFacebook(page, publication), true);
  assert.deepEqual(calls, ["GET pagina/published_posts", "POST pagina/photos"]);
});

test("publica no Instagram depois de a imagem estar pronta", async (t) => {
  const calls = mockMeta(t, [
    { data: [] },
    { id: "contentor" },
    { status_code: "FINISHED" },
    { id: "1" }
  ]);

  assert.equal(await publishToInstagram(page, publication), true);
  assert.deepEqual(calls, [
    "GET insta/media",
    "POST insta/media",
    "GET contentor",
    "POST insta/media_publish"
  ]);
});

test("não repete o que já foi publicado", async (t) => {
  const calls = mockMeta(t, [
    { data: [{ message: publication.caption }] },
    { data: [{ caption: publication.caption }] }
  ]);

  assert.equal(await publishToFacebook(page, publication), false);
  assert.equal(await publishToInstagram(page, publication), false);
  assert.equal(calls.length, 2);
});

test("não publica se não conseguir ver o que já lá está", async (t) => {
  const calls = mockMeta(t, [{ error: { message: "Token expirado" } }]);

  await assert.rejects(publishToFacebook(page, publication), /Token expirado/);
  assert.equal(calls.length, 1);
});

test("recusa um token com acesso a mais do que uma página", async (t) => {
  mockMeta(t, [{ data: [page, page] }]);

  await assert.rejects(getMontraPage("token"), /2 páginas/);
});
