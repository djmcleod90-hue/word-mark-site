// In-app purchases from the Android app: asks Google Play whether a purchase is real before crediting it.

import { createHash, createSign } from "node:crypto";
import type { Credit } from "./allowance.mts";

const PACKAGE_NAME = "ca.wordhound.app";

/** What each Google Play product adds. The price is set in the Play Console. */
export const GOOGLE_PRODUCTS: Record<string, Credit> = {
  scans15: { scans: 15 },
  checks150: { checks: 150 },
};

export interface VerifiedGooglePurchase { transactionId: string; productId: string; environment: string }

type Fetch = typeof fetch;

/** The service account Google gave for the Play Developer API (GOOGLE_PLAY_SERVICE_ACCOUNT, its JSON key file). */
function serviceAccount(env: Record<string, string | undefined>): { email: string; key: string; tokenURL: string } | null {
  try {
    const parsed = JSON.parse(env.GOOGLE_PLAY_SERVICE_ACCOUNT ?? "");
    if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string") return null;
    return { email: parsed.client_email, key: parsed.private_key, tokenURL: parsed.token_uri ?? "https://oauth2.googleapis.com/token" };
  } catch {
    return null;
  }
}

let cachedToken: { value: string; expires: number } | null = null;

/** A short-lived access token for the Play Developer API, signed with the service account's key. */
async function accessToken(env: Record<string, string | undefined>, fetchImpl: Fetch, now: number): Promise<string | null> {
  if (cachedToken && cachedToken.expires > now + 60_000) return cachedToken.value;
  const account = serviceAccount(env);
  if (!account) return null;
  const encode = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const issued = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: account.tokenURL, iat: issued, exp: issued + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(account.key).toString("base64url");
  const response = await fetchImpl(account.tokenURL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!response.ok) return null;
  const reply = await response.json() as { access_token?: string; expires_in?: number };
  if (!reply.access_token) return null;
  cachedToken = { value: reply.access_token, expires: now + (reply.expires_in ?? 3600) * 1000 };
  return reply.access_token;
}

/** Forgets the cached access token (for tests). */
export function resetGoogleToken() { cachedToken = null; }

/**
 * Checks a purchase token from the Android app with the Play Developer API. Only a completed purchase of one of
 * our products, for this app, passes. The token itself identifies the purchase, so it's what makes each purchase
 * count once. Purchases by the Play Console's licence testers pass too (as the App Store's sandbox does on iPhone),
 * so testers and Google's reviewers can buy; they're logged as "test".
 */
export async function verifyGooglePurchase(productId: string, purchaseToken: string,
  env: Record<string, string | undefined> = process.env, fetchImpl: Fetch = fetch, now = Date.now()): Promise<VerifiedGooglePurchase | null> {
  if (!GOOGLE_PRODUCTS[productId] || !/^[A-Za-z0-9._-]{20,4000}$/.test(purchaseToken)) return null;
  try {
    const token = await accessToken(env, fetchImpl, now);
    if (!token) return null;
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE_NAME}` +
      `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
    const response = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    const purchase = await response.json() as { purchaseState?: number; purchaseType?: number };
    // 0 is purchased; 1 is cancelled, 2 is still pending (e.g. paid in cash at a shop, not yet).
    if (purchase.purchaseState !== 0) return null;
    const transactionId = "google-" + createHash("sha256").update(purchaseToken).digest("hex");
    return { transactionId, productId, environment: purchase.purchaseType === 0 ? "test" : "production" };
  } catch {
    return null;
  }
}
