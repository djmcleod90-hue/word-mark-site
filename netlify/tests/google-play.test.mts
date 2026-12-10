import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { beforeEach, test } from "node:test";
import { resetGoogleToken, verifyGooglePurchase } from "../lib/google-play.mts";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const env = {
  GOOGLE_PLAY_SERVICE_ACCOUNT: JSON.stringify({
    client_email: "play@example.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
    token_uri: "https://oauth2.example/token",
  }),
};
const TOKEN = "abcdefghijklmnopqrstuvwxyz.AO-J1Oy_example";

/** A stand-in for Google: answers the token request, then the purchase lookup with `purchase`. */
function google(purchase: Record<string, unknown> | null, seen: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    if (url === "https://oauth2.example/token") return new Response(JSON.stringify({ access_token: "ACCESS", expires_in: 3600 }));
    if (purchase === null) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(purchase));
  }) as typeof fetch;
}

beforeEach(() => resetGoogleToken());

test("a completed purchase passes, keyed by its token", async () => {
  const seen: string[] = [];
  const result = await verifyGooglePurchase("scans15", TOKEN, env, google({ purchaseState: 0 }, seen));
  assert.equal(result?.productId, "scans15");
  assert.equal(result?.environment, "production");
  assert.match(result!.transactionId, /^google-[0-9a-f]{64}$/);
  assert.ok(seen[1].includes("/applications/ca.wordhound.app/purchases/products/scans15/tokens/"));
  const again = await verifyGooglePurchase("scans15", TOKEN, env, google({ purchaseState: 0 }));
  assert.equal(again?.transactionId, result?.transactionId);
});

test("a licence tester's purchase passes and is marked as a test", async () => {
  const result = await verifyGooglePurchase("checks150", TOKEN, env, google({ purchaseState: 0, purchaseType: 0 }));
  assert.equal(result?.environment, "test");
});

test("cancelled and pending purchases don't pass", async () => {
  assert.equal(await verifyGooglePurchase("scans15", TOKEN, env, google({ purchaseState: 1 })), null);
  assert.equal(await verifyGooglePurchase("scans15", TOKEN, env, google({ purchaseState: 2 })), null);
});

test("a purchase Google doesn't know doesn't pass", async () => {
  assert.equal(await verifyGooglePurchase("scans15", TOKEN, env, google(null)), null);
});

test("unknown products, odd tokens, and a missing service account don't pass", async () => {
  assert.equal(await verifyGooglePurchase("gamespack", TOKEN, env, google({ purchaseState: 0 })), null);
  assert.equal(await verifyGooglePurchase("scans15", "short", env, google({ purchaseState: 0 })), null);
  assert.equal(await verifyGooglePurchase("scans15", TOKEN, {}, google({ purchaseState: 0 })), null);
});
