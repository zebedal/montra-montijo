import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";

import {
  buildCaption,
  getInstagramTags,
  getPostForDate,
  isSamePost
} from "../lib/social/post";
import { SOCIAL_POSTS } from "../lib/social/posts";

const siteUrl = "https://www.montramontijo.pt";
const post = {
  id: "2027-01-01-teste",
  date: "2027-01-01",
  approved: true,
  business: { slug: "cafe-teste", name: "Café Teste", instagram: "cafeteste" },
  text: "Primeira linha.\n\nSegunda.",
  image: { photo: "businesses/1/images/1.webp", headline: "Título" }
};

test("só sai o que está aprovado para o próprio dia", () => {
  assert.equal(getPostForDate([post], "2027-01-01"), post);
  assert.equal(getPostForDate([post], "2027-01-02"), null);
  assert.equal(
    getPostForDate([{ ...post, approved: false }], "2027-01-01"),
    null
  );
});

test("o Facebook leva o link e o Instagram identifica o negócio", () => {
  const facebook = buildCaption({ post, network: "facebook", siteUrl, canBeClaimed: true });
  const instagram = buildCaption({ post, network: "instagram", siteUrl, canBeClaimed: true });

  assert.match(facebook, /\/negocio\/cafe-teste\?utm_source=facebook/);
  assert.doesNotMatch(facebook, /@cafeteste/);
  assert.match(instagram, /@cafeteste/);
  assert.doesNotMatch(instagram, /https:/);
});

test("não convida a reivindicar uma ficha que já tem dono", () => {
  const caption = (canBeClaimed: boolean) =>
    buildCaption({ post, network: "facebook", siteUrl, canBeClaimed });

  assert.match(caption(true), /reivindicá-la/);
  assert.doesNotMatch(caption(false), /reivindicá-la/);
});

test("reconhece uma publicação já feita, e não confunde publicações sem texto", () => {
  assert.ok(isSamePost("Primeira linha.\n\nA", "Primeira linha. \nB"));
  assert.ok(!isSamePost("Primeira linha.", "Outra"));
  assert.ok(!isSamePost("", undefined));
});

test("as publicações guardadas são válidas", () => {
  const unique = (values: string[]) =>
    assert.equal(new Set(values).size, values.length);

  unique(SOCIAL_POSTS.map(({ id }) => id));
  unique(SOCIAL_POSTS.map(({ date }) => date));
  // A primeira linha é o que evita publicar duas vezes.
  unique(SOCIAL_POSTS.map(({ text }) => text.split("\n")[0].trim()));

  for (const item of SOCIAL_POSTS) {
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.id.startsWith(`${item.date}-`), item.id);
    assert.ok(existsSync(`public/social/posts/${item.id}.jpg`), item.id);

    const caption = buildCaption({ post: item, network: "instagram", siteUrl, canBeClaimed: true });
    assert.ok(caption.length <= 2200, item.id);
  }
});

test("as publicações sobre negócios usam uma fotografia da própria ficha", () => {
  for (const { id, business, image } of SOCIAL_POSTS) {
    if (business) assert.match(image.photo ?? "", /^businesses\/[^/]+\/images\//, id);
  }
});

test("as publicações sem negócio levam à página certa e identificam as contas", () => {
  const event = {
    ...post,
    business: undefined,
    link: "/eventos/fim-de-semana",
    tags: ["orquestra", "camara"]
  };
  const caption = (network: "facebook" | "instagram") =>
    buildCaption({ post: event, network, siteUrl, canBeClaimed: false });

  assert.match(caption("facebook"), /\/eventos\/fim-de-semana\?utm_source=facebook/);
  assert.doesNotMatch(caption("facebook"), /@/);
  assert.match(caption("instagram"), /@orquestra @camara/);
  assert.match(caption("instagram"), /montijo\.pt\/eventos\/fim-de-semana\n/);
});

test("não repete a mesma conta nas etiquetas", () => {
  assert.deepEqual(getInstagramTags({ ...post, tags: ["cafeteste", "camara"] }), [
    "cafeteste",
    "camara"
  ]);
});

test("as publicações sem negócio têm fotografia, ou eventos com imagem e fonte", () => {
  for (const item of SOCIAL_POSTS) {
    assert.ok(getInstagramTags(item).length <= 20, item.id);
    if (item.business) continue;

    const { photo, events, source } = item.image;
    assert.ok(events ? events.length > 0 && source : photo, item.id);
    for (const event of events ?? []) assert.match(event.image, /^https:/, item.id);
  }
});

test("nunca há dois negócios seguidos", () => {
  const byDate = [...SOCIAL_POSTS].sort((a, b) => a.date.localeCompare(b.date));

  byDate.slice(1).forEach((item, index) => {
    assert.ok(!(item.business && byDate[index].business), item.id);
  });
});
