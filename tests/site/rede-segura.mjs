/*
 * Carregado antes do site (NODE_OPTIONS). Recusa qualquer ligação para fora
 * deste computador que não seja ao Stripe: nem a base de dados verdadeira, nem
 * o Resend, nem outro serviço, mesmo que o código mude.
 */
import net from "node:net";

const ALLOWED = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
  "api.stripe.com"
]);
const connect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options =
    typeof first === "object" && first !== null
      ? first
      : { host: typeof args[1] === "string" ? args[1] : undefined };
  const host = options.host ?? "localhost";

  if (!options.path && !ALLOWED.has(host)) {
    console.warn(`[testes] ligação recusada: ${host}`);
    process.nextTick(() =>
      this.destroy(new Error(`Ligação recusada nos testes: ${host}`))
    );
    return this;
  }

  return connect.apply(this, args);
};
