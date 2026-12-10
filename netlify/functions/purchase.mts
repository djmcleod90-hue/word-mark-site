// POST /api/purchase — credits Close Reads and sentence checks bought in the app: on iPhone after checking
// Apple's signature, on Android after asking Google Play.

import type { Config } from "@netlify/functions";
import { creditPurchase, type Credit } from "../lib/allowance.mts";
import { GOOGLE_PRODUCTS, verifyGooglePurchase } from "../lib/google-play.mts";
import { blobStore, deviceID, json } from "../lib/http.mts";
import { PRODUCTS, verifyPurchase } from "../lib/purchases.mts";

export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const id = deviceID(req);
  if (!id) return json({ error: "Missing device ID" }, 400);
  let body: { transaction?: unknown; platform?: unknown; productId?: unknown; purchaseToken?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Expected JSON" }, 400); }

  let purchase: { transactionId: string; productId: string; environment: string } | null;
  let credit: Credit | undefined;
  if (body.platform === "android") {
    const productId = typeof body.productId === "string" ? body.productId : "";
    const token = typeof body.purchaseToken === "string" ? body.purchaseToken : "";
    purchase = productId && token ? await verifyGooglePurchase(productId, token) : null;
    credit = purchase ? GOOGLE_PRODUCTS[purchase.productId] : undefined;
  } else {
    const jws = typeof body.transaction === "string" && body.transaction.length < 20_000 ? body.transaction : "";
    purchase = jws ? await verifyPurchase(jws) : null;
    credit = purchase ? PRODUCTS[purchase.productId] : undefined;
  }
  if (!purchase || !credit) return json({ error: "invalid-purchase" }, 400);

  const { result, allowance } = await creditPurchase(blobStore(), id, purchase.transactionId, credit, new Date());
  console.log(`purchase ${result} ${purchase.productId} env=${purchase.environment}`);
  return json({ result, allowance });
};

export const config: Config = { path: "/api/purchase" };
