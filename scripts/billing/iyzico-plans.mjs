#!/usr/bin/env node
// Creates the bot packages in iyzico (one subscription product and one monthly pricing plan
// each) and prints the IYZICO_PRICING_PLANS value to put in the server's environment.
// docs/billing-iyzico.md, "Setting up iyzico". Run it yourself, with your own keys:
//
//   IYZICO_API_KEY=... IYZICO_SECRET_KEY=... node scripts/billing/iyzico-plans.mjs prices.json
//
// prices.json: the monthly lira charged, by offer id: the `try` of each package in
// lib/billing/catalog.ts (its euro list price at `eurTry`), e.g. {"bots-money": 1610, "bots-people": 1050}.
// Plans stay in TRY: iyzico's EUR plans take only cards issued abroad.
// Only the offers listed are made. Sandbox by default (https://sandbox-api.iyzipay.com);
// production needs IYZICO_BASE_URL=https://api.iyzipay.com AND --live. No trial on the plan:
// the 7-day trial runs on our side, without a card (lib/billing/catalog.ts).
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const names = {
  "bots-money": "Sandy Labs: Para işleri",
  "bots-people": "Sandy Labs: Müşteri ve ekip",
  "bots-growth": "Sandy Labs: Satış ve büyüme",
  "bots-brand": "Sandy Labs: Marka ve pazarlama",
};

const [file, flag] = process.argv.slice(2);
const key = process.env.IYZICO_API_KEY;
const secret = process.env.IYZICO_SECRET_KEY;
const base = (process.env.IYZICO_BASE_URL || "https://sandbox-api.iyzipay.com").replace(/\/$/, "");
if (!file || !key || !secret) {
  console.error("Usage: IYZICO_API_KEY=… IYZICO_SECRET_KEY=… node scripts/billing/iyzico-plans.mjs prices.json [--live]");
  process.exit(2);
}
if (!base.includes("sandbox") && flag !== "--live") {
  console.error(`${base} is production: add --live if you mean it.`);
  process.exit(2);
}
const prices = JSON.parse(readFileSync(file, "utf8"));

async function call(path, body) {
  const text = JSON.stringify(body);
  const rnd = randomUUID();
  const signature = createHmac("sha256", secret).update(rnd + path + text).digest("hex");
  const auth = Buffer.from(`apiKey:${key}&randomKey:${rnd}&signature:${signature}`).toString("base64");
  const res = await fetch(base + path, {
    method: "POST",
    headers: { authorization: `IYZWSv2 ${auth}`, "x-iyzi-rnd": rnd, "content-type": "application/json" },
    body: text,
  });
  const json = await res.json();
  if (json.status !== "success") throw new Error(`${path}: ${json.errorCode ?? res.status} ${json.errorMessage ?? ""}`);
  return json.data;
}

const plans = {};
for (const [offer, amount] of Object.entries(prices)) {
  if (!names[offer]) throw new Error(`Unknown offer ${offer} (known: ${Object.keys(names).join(", ")})`);
  if (typeof amount !== "number" || !(amount > 0)) throw new Error(`${offer}: the price must be a positive number`);
  const product = await call("/v2/subscription/products", { locale: "tr", conversationId: offer, name: names[offer] });
  const plan = await call(`/v2/subscription/products/${product.referenceCode}/pricing-plans`, {
    locale: "tr",
    conversationId: offer,
    name: `${names[offer]} (aylık)`,
    // As iyzico's own SDK sends it: a decimal string ("1490.0").
    price: Number.isInteger(amount) ? `${amount}.0` : String(amount),
    currencyCode: "TRY",
    paymentInterval: "MONTHLY",
    paymentIntervalCount: 1,
    planPaymentType: "RECURRING",
  });
  plans[offer] = plan.referenceCode;
  console.error(`${offer}: product ${product.referenceCode}, plan ${plan.referenceCode} (${amount} TRY / month)`);
}
console.log(`IYZICO_PRICING_PLANS=${JSON.stringify(plans)}`);
console.error("These must equal the lira prices in lib/billing/catalog.ts (`price.try`), so the page shows what is charged.");
