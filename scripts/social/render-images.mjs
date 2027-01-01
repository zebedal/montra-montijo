// Cria as imagens em falta: npx tsx scripts/social/render-images.mjs [id]
// Com um id, volta a criar essa imagem. Precisa do Playwright, que não é
// dependência do site: está instalado nas sessões do Claude.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { getSiteHost } from "../../lib/site-url.ts";
import { SOCIAL_POSTS } from "../../lib/social/posts.ts";
import { TERRA } from "../../lib/terra.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const file = (path) => new URL(path, import.meta.url);
const data = (path, type) =>
  `data:${type};base64,${readFileSync(file(path)).toString("base64")}`;
const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Imagem em falta (${response.status}): ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  return `data:${response.headers.get("content-type")};base64,${bytes.toString("base64")}`;
}

/** Fotografia ou logótipo que o dono pôs na ficha. */
const media = (path) => download(`${TERRA.mediaUrl}/${path}`);

const awning = Array.from(
  { length: 9 },
  (_, i) => `<i style="background:${i % 2 ? "#fff" : TERRA.brandColor}"></i>`
).join("");

async function html({ business, image }) {
  const local = (name) => data(`imagens/${name}`, "image/jpeg");
  const photo = !image.photo
    ? null
    : business
      ? await media(image.photo)
      : local(image.photo);
  const events = await Promise.all(
    (image.events ?? []).map(async (event) => ({
      ...event,
      image: await download(event.image)
    }))
  );
  const logo = image.logo ? await media(image.logo) : null;

  return `<!doctype html><meta charset=utf8><style>
@font-face{font-family:A;font-weight:500;src:url(${data("fonts/archivo-latin-500-normal.woff2", "font/woff2")})}
@font-face{font-family:A;font-weight:800;src:url(${data("fonts/archivo-latin-800-normal.woff2", "font/woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;overflow:hidden;position:relative;background:#fff;color:#151515;font:500 34px/1.25 A}
.photo{position:absolute;inset:0 0 auto;height:880px;background:${photo ? `url(${photo})` : TERRA.brandColor} ${image.position ?? "center"}/cover}
.awning{position:absolute;left:0;right:0;top:0;height:92px;display:flex;filter:drop-shadow(0 8px 10px #0006)}
.awning i{flex:1;border-radius:0 0 60px 60px}
.sign{position:absolute;left:56px;top:808px;max-width:968px;height:144px;display:flex;background:#151515;color:#fff}
.sign img{width:144px;height:144px;object-fit:contain;background:#fff;border:4px solid #151515}
.sign div{padding:0 40px 0 32px;display:flex;flex-direction:column;justify-content:center}
.sign b{font-weight:800;font-size:54px;line-height:1.1;letter-spacing:-.02em;white-space:nowrap}
.sign span{font-size:30px;color:#e9e4d8}
h1{position:absolute;left:56px;right:56px;top:990px;height:204px;display:flex;align-items:center;font:800 88px/1.04 A;letter-spacing:-.035em;text-wrap:balance}
footer{position:absolute;left:0;right:0;bottom:0;height:128px;background:${TERRA.brandColor};color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 0 0 56px;font-size:30px;line-height:1.2}
footer b{display:block;font:800 42px/1.15 A;letter-spacing:-.02em}
footer div:last-child{background:#fff;height:128px;padding:20px 48px 0 40px}
footer img{height:88px}
.credit{position:absolute;left:0;top:848px;background:#000a;color:#fff;font-size:19px;line-height:32px;padding:0 14px 0 56px}
.screen h1{top:900px;right:auto;width:470px;height:302px}
.phone{position:absolute;right:56px;top:150px;width:470px;height:1020px;border:14px solid #151515;border-radius:58px;background:#fff top/100% auto no-repeat;box-shadow:0 14px 40px #0007}
.left .phone{right:auto;left:56px}
.left h1,.left .credit{left:572px}
.left .credit{padding-left:14px}
.agenda .awning{display:none}
.agenda h1{top:0;height:132px;font-size:80px;white-space:nowrap}
.events{position:absolute;left:0;right:0;top:132px;height:1106px;padding:0;display:flex;flex-direction:column}
.events li{flex:1;min-height:0;display:flex;flex-direction:column;list-style:none}
.events figure{flex:1;min-height:0;margin:0;background-size:cover}
.events section{height:164px;flex:none;display:flex;align-items:center;padding:0 56px}
.events time{width:228px;flex:none;font-size:36px;line-height:1.15}
.events time b{display:block;font:800 52px/1.1 A;letter-spacing:-.03em}
.events section div{display:flex;flex-direction:column;gap:6px;font-size:27px;line-height:1.2;text-wrap:balance}
.events section div b{font:800 38px/1.08 A;letter-spacing:-.025em}
.events li{position:relative;overflow:hidden;background:#151515;color:#fff}
.events .blur{position:absolute;inset:-60px;background-size:cover;background-position:50% 100%;filter:blur(36px) brightness(.3)}
.events figure{position:absolute;left:0;right:0;top:0;height:424px;mask-image:linear-gradient(#000 86%,#0000)}
.events section{position:absolute;left:0;right:0;bottom:0;height:172px;text-shadow:0 2px 10px #000a}
.agenda footer{height:112px;background:#fff;color:#151515;font-size:24px}
.agenda footer b{font-size:34px}
.agenda footer div:last-child{height:106px;padding:13px 56px 0 0}
.agenda footer img{height:80px}
</style>
<body class="${image.events ? "agenda" : image.screen ? `screen ${image.screenSide ?? ""}` : ""}">
${image.events ? "" : "<div class=photo></div>"}<div class=awning>${awning}</div>
${image.credit ? `<div class=credit>${escape(image.credit)}</div>` : ""}
${business ? `<div class=sign>${logo ? `<img src="${logo}">` : ""}<div><b>${escape(business.name)}</b><span>${escape(image.place)}</span></div></div>` : ""}
${image.screen ? `<div class=phone style="background-image:url(${local(image.screen)})"></div>` : ""}
${image.events ? `<ul class=events>${events.map((event) => `<li><div class=blur style="background-image:url(${event.image})"></div><figure style="background-image:url(${event.image});background-position:${event.position ?? "center"}"></figure><section><time><b>${escape(event.day)}</b>${escape(event.time)}</time><div><b>${escape(event.title)}</b><span>${escape(event.place)}</span></div></section></li>`).join("")}</ul>` : ""}
<h1><span>${escape(image.headline)}</span></h1>
<footer><div>${business ? `Descubra mais negócios ${TERRA.of}` : image.events ? `Informação e imagens: ${escape(image.source)}` : TERRA.slogan}<b>${getSiteHost()}</b></div><div><img src="${data("../../public/images/new-logo.png", "image/png")}"></div></footer>`;
}

const only = process.argv[2];
const output = (id) => file(`../../public/social/posts/${id}.jpg`);
const posts = SOCIAL_POSTS.filter(({ id }) =>
  only ? id === only : !existsSync(output(id))
);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });

for (const post of posts) {
  await page.setContent(await html(post));
  // Só com a letra carregada se sabe a largura dos textos.
  await page.evaluate(async () => {
    await document.fonts.ready;
    const fit = (selector, tooBig) => {
      const element = document.querySelector(selector);
      if (!element) return;
      let size = parseFloat(getComputedStyle(element).fontSize);
      while (tooBig(element)) element.style.fontSize = `${--size}px`;
    };
    fit(".sign b", (name) => name.offsetWidth > 750);
    fit("h1", (title) => title.firstChild.offsetHeight > title.clientHeight || title.scrollWidth > title.clientWidth);
  });
  await page.screenshot({ path: output(post.id).pathname, type: "jpeg", quality: 88 });
  console.log(`public/social/posts/${post.id}.jpg`);
}

await browser.close();
