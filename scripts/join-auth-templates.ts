import { readFileSync } from "node:fs";

import { joinAuthTemplates } from "../lib/emails/shared-auth-template";

/*
 * Junta num só os modelos de email dos sites que usam o mesmo projeto Supabase
 * e escreve o resultado no ecrã. O primeiro é o que serve por omissão.
 *
 *   yarn -s tsx scripts/join-auth-templates.ts https://www.a.pt=a.html https://www.b.pt=b.html
 */
const sites = process.argv.slice(2).map((argument) => {
  const separator = argument.indexOf("=");

  return {
    siteUrl: argument.slice(0, separator),
    content: readFileSync(argument.slice(separator + 1), "utf8")
  };
});

process.stdout.write(`${joinAuthTemplates(sites)}\n`);
