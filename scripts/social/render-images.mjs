// Cria as imagens em falta: npx tsx scripts/social/render-images.mjs [id]
// Com um id, volta a criar essa imagem. Precisa do Playwright, que não é
// dependência do site: está instalado nas sessões do Claude.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as lucide from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SOCIAL_POSTS } from "../../lib/social/posts.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const file = (path) => new URL(path, import.meta.url);
const data = (path, type) =>
  `data:${type};base64,${readFileSync(file(path)).toString("base64")}`;
const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const CUSTOM_ICONS = {
  shoe: '<path d="M2.500 5.500c1.200 3.200 3.400 4.600 6 6.300 2.700 1.800 5.200 3.700 9 4 2 .2 3.700.6 4 2.200H15c-3.500 0-5.300-2.700-8.200-4.300L6 13.200V18.500H4.600L4 12C2.600 10.300 2 8 2.500 5.500z"/>'
};

function icon(name) {
  if (CUSTOM_ICONS[name]) {
    return `<svg viewBox="0 0 24 24">${CUSTOM_ICONS[name]}</svg>`;
  }
  if (!lucide[name]) throw new Error(`Ícone desconhecido: ${name}`);
  return renderToStaticMarkup(createElement(lucide[name]));
}

const stripes = Array.from(
  { length: 9 },
  (_, i) => `<i style="background:${i % 2 ? "#fff" : "#0a7a3b"}"></i>`
).join("");

function html({ business, image }) {
  const name = business?.name ?? "Montra Montijo";
  return `<!doctype html><meta charset=utf8><style>
@font-face{font-family:A;font-weight:500;src:url(${data("fonts/archivo-latin-500-normal.woff2", "font/woff2")})}
@font-face{font-family:A;font-weight:800;src:url(${data("fonts/archivo-latin-800-normal.woff2", "font/woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;overflow:hidden;position:relative;background:#e9e4d8;color:#151515;font:500 36px/1.25 A}
header{height:138px;background:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 56px;font-size:32px}
header img{height:84px}
.sign{position:absolute;left:56px;right:56px;top:186px;height:236px;background:#151515;color:#fff;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
.sign b{font-weight:800;letter-spacing:-.025em;line-height:1.05;white-space:nowrap;font-size:120px}
.sign span{font-size:36px;margin-top:14px;color:#e9e4d8}
.awning{position:absolute;left:32px;right:32px;top:422px;height:124px;display:flex;z-index:1}
.awning i{flex:1;border:4px solid #151515;border-top:0;border-radius:0 0 56px 56px;margin-left:-4px}
.front{position:absolute;left:56px;right:56px;top:422px;bottom:186px;background:#fff;border:4px solid #151515;border-bottom:0;padding:166px 44px 0;display:flex;gap:48px}
.window{width:400px;height:496px;border:4px solid #151515;background:#cfe3d6;display:flex;align-items:flex-end;justify-content:center;position:relative}
.window:after{content:"";position:absolute;left:0;right:0;bottom:0;height:76px;border-top:4px solid #151515;background:#fff}
.window svg{width:290px;height:290px;margin-bottom:46px;fill:none;stroke:#151515;stroke-width:.8;stroke-linecap:round;stroke-linejoin:round}
ul{list-style:none;padding:0;flex:1}
li{padding:26px 0;border-bottom:3px solid #e6e6e6;font-size:40px;line-height:1.2;text-wrap:balance}
li:first-child{padding-top:6px}
li:last-child{border:0;font-weight:800}
footer{position:absolute;left:0;right:0;bottom:0;height:186px;background:#0a7a3b;color:#fff;padding:32px 56px;font-size:34px}
footer b{display:block;font:800 64px/1.15 A;letter-spacing:-.02em}
</style>
<header><img src="${data("../../public/images/new-logo.png", "image/png")}"><span>${business ? "Conhece este negócio?" : "Comércio local"}</span></header>
<div class=sign><b>${escape(name)}</b><span>${escape(image.category)}</span></div>
<div class=awning>${stripes}</div>
<div class=front><div class=window>${icon(image.icon)}</div><ul>${[...image.facts, image.address].filter(Boolean).map((fact) => `<li>${escape(fact)}</li>`).join("")}</ul></div>
<footer>${business ? "Descubra mais negócios da nossa terra" : "O que é nosso, mostra-se"}<b>www.montramontijo.pt</b></footer>`;
}

const only = process.argv[2];
const output = (id) => file(`../../public/social/posts/${id}.jpg`);
const posts = SOCIAL_POSTS.filter(({ id }) =>
  only ? id === only : !existsSync(output(id))
);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });

for (const post of posts) {
  await page.setContent(html(post));
  // Só com a letra carregada se sabe a largura do nome.
  await page.evaluate(async () => {
    await document.fonts.ready;
    const name = document.querySelector(".sign b");
    for (let size = 120; name.offsetWidth > 880; size--) {
      name.style.fontSize = `${size}px`;
    }
  });
  await page.screenshot({ path: output(post.id).pathname, type: "jpeg", quality: 88 });
  console.log(`public/social/posts/${post.id}.jpg`);
}

await browser.close();
