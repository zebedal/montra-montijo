import { createServer } from "node:http";

import { CORREIO } from "./ambiente";

/* Faz de Resend: guarda os emails que o site manda, sem enviar nenhum. */
const emails: unknown[] = [];

createServer(async (request, response) => {
  if (request.method === "POST") {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    emails.push(...(Array.isArray(body) ? body : [body]));
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify({ id: crypto.randomUUID() }));
    return;
  }
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(emails));
}).listen(Number(new URL(CORREIO).port));
