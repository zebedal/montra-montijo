import { spawnSync } from "node:child_process";
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import Stripe from "stripe";

import { TERRA } from "../../terra/config";
import {
  BASE_DE_DADOS,
  getSiteEnv,
  getStripeKey,
  MONTRA,
  SUPABASE_CLI,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL
} from "./ambiente";

/*
 * Prepara os testes no browser: uma base de dados nova e vazia, os preços de
 * teste no Stripe e o site compilado a apontar para eles.
 */
const WITHOUT = "studio,realtime,edge-runtime,logflare,vector,imgproxy,postgres-meta,supavisor";
/** A última migração que já está em `supabase/esquema.sql`. */
const SCHEMA_VERSION = "20270102132732";

function run(command: string, args: string[], env = {}) {
  const { status } = spawnSync(command, args, {
    stdio: "inherit",
    env: { ...process.env, ...env }
  });
  if (status !== 0) throw new Error(`Falhou: ${command} ${args[0]}`);
}

function supabase(...args: string[]) {
  run("npx", ["--yes", SUPABASE_CLI, ...args, "--workdir", "tests/site"]);
}

async function createDatabase() {
  copyFileSync(
    "supabase/templates/confirmacao-registo.html",
    "tests/site/supabase/confirmacao.html"
  );
  // Apaga só a cópia local `montra-testes`, para começar sempre vazia.
  supabase("stop", "--no-backup");
  supabase("start", "-x", WITHOUT);

  const client = new Client({ connectionString: BASE_DE_DADOS });
  await client.connect();
  await client.query(readFileSync("supabase/esquema.sql", "utf8"));

  const migrations = readdirSync("supabase/migrations")
    .filter((file) => /^\d{14}_/.test(file) && file.slice(0, 14) > SCHEMA_VERSION)
    .sort();
  for (const file of migrations) {
    console.log(`Migração ${file}`);
    await client.query(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }

  await client.query(readFileSync("tests/site/dados.sql", "utf8"));
  for (const { slug, name } of TERRA.serviceAreas) {
    await client.query(
      "insert into public.service_areas (slug, name) values ($1, $2)",
      [slug, name]
    );
  }
  await client.query("notify pgrst, 'reload schema'");
  await client.end();

  const { error } = await createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY
  ).auth.admin.createUser({ ...MONTRA, email_confirm: true });
  if (error) throw error;
}

async function getPrices() {
  const key = getStripeKey();
  if (!key) return { featured: "price_destaque", premium: "price_premium" };

  const stripe = new Stripe(key);
  const keys = {
    featured: "montra_testes_destaque",
    premium: "montra_testes_premium"
  };
  const existing = await stripe.prices.list({
    lookup_keys: Object.values(keys)
  });
  const getPrice = async (plan: "featured" | "premium", amount: number) =>
    existing.data.find((price) => price.lookup_key === keys[plan])?.id ??
    (
      await stripe.prices.create({
        currency: "eur",
        unit_amount: amount,
        recurring: { interval: "month" },
        lookup_key: keys[plan],
        product_data: { name: `Testes no browser: ${plan}` }
      })
    ).id;

  return {
    featured: await getPrice("featured", 499),
    premium: await getPrice("premium", 999)
  };
}

async function main() {
  const [prices] = await Promise.all([getPrices(), createDatabase()]);
  writeFileSync("tests/site/.precos.json", JSON.stringify(prices));
  run("yarn", ["next", "build"], getSiteEnv(prices));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
