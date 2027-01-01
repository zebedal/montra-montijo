import { MONTRA_EMAIL } from "../montra-email";
import { getSiteUrl, getSiteHost } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";
import { THEME } from "@/terra/theme";

const COLORS = THEME.email;

/*
 * Modelo comum a todos os emails da Montra. Usa tabelas e estilos inline
 * porque muitos programas de email ignoram o CSS moderno.
 *
 * As funções recebem HTML: passa por `escapeHtml` tudo o que vier de fora.
 */
const SITE_URL = getSiteUrl();
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LINK_STYLE = `color:${COLORS.link};text-decoration:underline;`;

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function emailLink(label: string, url: string) {
  return `<a href="${url}" style="${LINK_STYLE}">${label}</a>`;
}

export function emailParagraph(html: string) {
  return `<p style="margin:16px 0 0;font-size:16px;line-height:1.65;color:#374151;">${html}</p>`;
}

export function emailNote(html: string) {
  return `<p style="margin:16px 0 0;font-size:14px;line-height:1.65;color:#6b7280;">${html}</p>`;
}

export function emailPanel(html: string) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 0;background:${COLORS.panel};border-radius:10px;"><tr><td style="padding:18px 20px;font-size:15px;line-height:1.65;color:#374151;">${html}</td></tr></table>`;
}

export function emailDetails(rows: Array<[label: string, html: string]>) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0;font-size:15px;line-height:1.6;">${rows
    .map(
      ([label, html]) =>
        `<tr><td valign="top" style="padding:8px 12px 8px 0;width:110px;color:#6b7280;">${label}</td><td style="padding:8px 0;color:#1f2937;word-break:break-word;">${html}</td></tr>`
    )
    .join("")}</table>`;
}

export function emailButton(label: string, url: string) {
  return `<table role="presentation" class="btn" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 0;"><tr><td align="center" bgcolor="${COLORS.button}" style="border-radius:9px;"><a href="${url}" style="display:inline-block;padding:16px 28px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700;border-radius:9px;">${label}</a></td></tr></table>`;
}

function awning() {
  return Array.from({ length: 9 }, (_, index) => {
    const isGreen = index % 2 === 0;
    const topRadius =
      index === 0 ? "14px 0" : index === 8 ? "0 14px" : "0 0";

    return `<td height="30" bgcolor="${isGreen ? COLORS.awning : "#ffffff"}" style="height:30px;line-height:30px;font-size:0;border:1px solid ${isGreen ? COLORS.awning : COLORS.awningLine};border-top:0;border-radius:${topRadius} 16px 16px;">&nbsp;</td>`;
  }).join("");
}

type RenderEmailParams = {
  title: string;
  preheader: string;
  content: string;
  footer?: string;
};

export function renderEmail({
  title,
  preheader,
  content,
  footer = `Precisa de ajuda? Escreva para ${emailLink(MONTRA_EMAIL, `mailto:${MONTRA_EMAIL}`)}.`
}: RenderEmailParams) {
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<title>${title}</title>
<style>@media (max-width:520px){.px{padding-left:24px!important;padding-right:24px!important}.h1{font-size:25px!important}.btn{width:100%!important}.btn a{display:block!important;text-align:center!important}}</style>
</head>
<body style="margin:0;padding:0;background:${COLORS.background};font-family:${FONT};color:#1f2937;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${COLORS.background};"><tr><td align="center" style="padding:28px 12px 36px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border-radius:14px;">
<tr><td style="padding:0;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;"><tr>${awning()}</tr></table></td></tr>
<tr><td class="px" style="padding:30px 44px 0;"><img src="${SITE_URL}/images/new-logo.png" alt="${TERRA.siteName}" width="190" style="display:block;width:190px;height:auto;border:0;"></td></tr>
<tr><td class="px" style="padding:28px 44px 36px;">
<h1 class="h1" style="margin:0;font-size:29px;line-height:1.25;letter-spacing:-.01em;color:#111827;">${title}</h1>
${content}
</td></tr>
<tr><td class="px" style="padding:22px 44px 28px;border-top:1px solid #e5e7eb;font-size:13px;line-height:1.65;color:#6b7280;">
<p style="margin:0;">${footer}</p>
<p style="margin:12px 0 0;">${emailLink(getSiteHost().replace(/^www\./, ""), SITE_URL)} · ${emailLink("Política de privacidade", `${SITE_URL}/politica-de-privacidade`)}</p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
