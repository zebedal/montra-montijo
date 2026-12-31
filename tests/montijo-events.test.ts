import assert from "node:assert/strict";
import test from "node:test";

import { buildEventRows } from "../lib/rss/event-rows";
import { parseMontijoEvents } from "../lib/rss/events";

const site = "https://www.mun-montijo.pt/eventos";
const item = (title: string, path: string, extra = "") => `
  <item>
    <title>${title}</title>
    <link>${site}/${path}</link>
    <guid>${site}/${path}</guid>
    <pubDate>Fri, 18 Sep 2026 21:00:00 GMT</pubDate>
    ${extra}
  </item>`;
const feed = (...items: string[]) =>
  `<?xml version="1.0"?><rss><channel>${items.join("")}</channel></rss>`;

test("lê o título, a data, a imagem e o texto de um evento", () => {
  const [event] = parseMontijoEvents(
    feed(
      item(
        "M&#250;sica no Parque",
        "musica",
        `<category>Música</category><description><![CDATA[
          <img src="https://exemplo.pt/mini.jpg"><img src="https://exemplo.pt/grande.jpg">
          <p>Entrada livre &amp; familiar</p>
        ]]></description>`
      )
    )
  );

  assert.equal(event.title, "Música no Parque");
  assert.equal(event.eventDate, "2026-09-18T21:00:00.000Z");
  assert.equal(event.imageUrl, "https://exemplo.pt/grande.jpg");
  assert.equal(event.descriptionText, "Entrada livre & familiar");
  assert.deepEqual(event.categories, ["Música"]);
});

test("um título ou categoria só com números não faz falhar a importação", () => {
  const events = parseMontijoEvents(
    feed(item("2026", "ano", "<category>2026</category>"), item("Feira", "feira"))
  );

  assert.deepEqual(
    events.map(({ title }) => title),
    ["2026", "Feira"]
  );
});

test("ignora eventos sem data válida e aceita uma lista vazia", () => {
  const invalid = item("Sem data", "x").replace(/<pubDate>.*<\/pubDate>/, "");

  assert.deepEqual(parseMontijoEvents(feed(invalid)), []);
  assert.deepEqual(parseMontijoEvents(feed()), []);
});

test("eventos repetidos ou com o mesmo fim de URL não colidem", () => {
  const rows = buildEventRows({
    events: parseMontijoEvents(
      feed(
        item("Feira", "2026/feira"),
        item("Feira", "2027/feira"),
        item("Feira atualizada", "2026/feira")
      )
    ),
    storedEvents: []
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].title, "Feira atualizada");
  assert.deepEqual(
    rows.map(({ slug }) => slug),
    ["feira", "feira-2"]
  );
});

test("um evento já guardado mantém o endereço e os novos não o ocupam", () => {
  const rows = buildEventRows({
    events: parseMontijoEvents(
      feed(item("Feira", "2026/feira"), item("Feira", "2027/feira"))
    ),
    storedEvents: [
      { source_guid: `${site}/2027/feira`, slug: "feira" },
      { source_guid: "antigo", slug: "feira-2" }
    ]
  });

  assert.deepEqual(
    rows.map(({ slug }) => slug),
    ["feira-3", "feira"]
  );
});

test("um evento com um endereço que não é http(s) é ignorado", () => {
  const xml = feed(item("Falso", "falso")).replace(
    `<link>${site}/falso</link>`,
    "<link>javascript:alert(1)</link>"
  );

  assert.equal(parseMontijoEvents(xml).length, 0);
});
