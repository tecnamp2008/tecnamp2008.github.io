// Log the Sky — Paddle webhook -> Firestore "pro" status
//
// This is the ONLY place that is allowed to set pro:true on a user. The website
// itself never does this — it can only start a checkout. That way nobody can grant
// themselves Pro from the browser console; only a verified, signed webhook from
// Paddle can flip this flag.
//
// Deploy this as a Cloudflare Worker (Workers & Pages -> Create -> Create Worker,
// paste this whole file into the editor, Save and deploy).
//
// Then add these under the Worker's Settings -> Variables and Secrets (as
// "Secret" type, not plain text, so they're encrypted and never shown again):
//
//   PADDLE_WEBHOOK_SECRET  - from Paddle: Developer Tools -> Notifications ->
//                            your destination for this Worker's URL. Paddle shows
//                            this secret once when you create the destination.
//   PADDLE_WEBHOOK_SECRET_SANDBOX - the same, from the Paddle sandbox account
//                            (only needed while testing)
//   FIREBASE_PROJECT_ID    - your Firebase project ID (e.g. "logthesky-xxxxx")
//   FIREBASE_CLIENT_EMAIL  - the "client_email" value from your Firebase service
//                            account JSON (Firebase console -> Project settings ->
//                            Service accounts -> Generate new private key)
//   FIREBASE_PRIVATE_KEY   - the "private_key" value from that same JSON file,
//                            pasted exactly as it appears between the quotes
//                            (including every "\n" — this code un-escapes them)
//
// Nothing above should ever be pasted into this file or committed to GitHub.

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("Log the Sky Paddle webhook is running.", { status: 200 });
    }

    const raw = await request.text();
    const sigHeader = request.headers.get("paddle-signature") || "";
    const ok =
      (await verifyPaddleSignature(raw, sigHeader, env.PADDLE_WEBHOOK_SECRET)) ||
      (await verifyPaddleSignature(raw, sigHeader, env.PADDLE_WEBHOOK_SECRET_SANDBOX));
    if (!ok) return new Response("invalid signature", { status: 401 });

    let event;
    try {
      event = JSON.parse(raw);
    } catch (e) {
      return new Response("bad json", { status: 400 });
    }

    try {
      await handleEvent(event, env);
    } catch (e) {
      // Log it (visible in the Worker's "Logs" tab) and answer with an error, so Paddle
      // sends the event again: someone who has paid must not miss out on Pro.
      console.log("handler error:", event && event.event_type, e && e.message);
      return new Response("not saved, send again", { status: 500 });
    }
    return new Response("OK", { status: 200 });
  }
};

// ---------- Paddle signature verification ----------
// Paddle-Signature header looks like: ts=1671552777;h1=<hex>;h1=<hex-during-rotation>
// Signed material is "{ts}:{raw body}", HMAC-SHA256, keyed with the destination's secret.
async function verifyPaddleSignature(rawBody, header, secret) {
  if (!secret) return false;
  const parts = header.split(";").map((p) => p.trim());
  const ts = (parts.find((p) => p.startsWith("ts=")) || "").slice(3);
  const sigs = parts.filter((p) => p.startsWith("h1=")).map((p) => p.slice(3));
  if (!ts || sigs.length === 0) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}:${rawBody}`));
  const expected = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");

  return sigs.some((h1) => timingSafeEqual(h1, expected));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- Event handling ----------
async function handleEvent(event, env) {
  const type = event.event_type;
  const data = event.data || {};
  const uid = data.custom_data && data.custom_data.uid;
  if (!uid) return; // not a checkout we started (or custom_data missing)

  if (type === "transaction.completed") {
    // Fires for the initial purchase AND every successful renewal.
    await setDirectoryFields(env, uid, { pro: true, proSince: new Date().toISOString() });
  } else if (
    type === "subscription.canceled" ||
    type === "subscription.paused" ||
    type === "subscription.past_due"
  ) {
    // Pro given by hand in Site control (proBy is set) stays, whatever happens to a subscription.
    if (await grantedByAdmin(env, uid)) return;
    await setDirectoryFields(env, uid, { pro: false });
  }
  // All other event types are ignored.
}

async function grantedByAdmin(env, uid) {
  const token = await getGoogleAccessToken(env);
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/directory/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 404) return false;
  if (!res.ok) throw new Error(`Firestore read failed (${res.status})`);
  const doc = await res.json();
  return !!(doc.fields && doc.fields.proBy && doc.fields.proBy.stringValue);
}

async function setDirectoryFields(env, uid, fields) {
  const token = await getGoogleAccessToken(env);
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const url =
    `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/directory/${encodeURIComponent(uid)}` +
    `?${mask}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: toFirestoreFields(fields) })
  });
  if (!res.ok) {
    throw new Error(`Firestore write failed (${res.status}): ${await res.text()}`);
  }
}

function toFirestoreFields(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "boolean") out[k] = { booleanValue: v };
    else if (typeof v === "number") out[k] = { doubleValue: v };
    else out[k] = { stringValue: String(v) };
  }
  return out;
}

// ---------- Google service-account auth (JWT bearer flow) ----------
// No SDK / npm dependency — Cloudflare Workers can't run the Node Firebase Admin SDK,
// so this signs its own short-lived JWT with the service account's private key and
// exchanges it for an OAuth2 access token, same as firebase-admin does under the hood.
let cachedToken = null;
let cachedTokenExp = 0;

async function getGoogleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && now < cachedTokenExp - 60) return cachedToken;

  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: env.FIREBASE_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  };
  const jwt = await signJwt(header, claims, env.FIREBASE_PRIVATE_KEY);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body:
      "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") +
      "&assertion=" + encodeURIComponent(jwt)
  });
  const json = await res.json();
  if (!json.access_token) throw new Error("Google token exchange failed: " + JSON.stringify(json));

  cachedToken = json.access_token;
  cachedTokenExp = now + (json.expires_in || 3600);
  return cachedToken;
}

function b64url(bytes) {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlStr(str) {
  return b64url(new TextEncoder().encode(str));
}

async function signJwt(header, claims, pem) {
  const encHeader = b64urlStr(JSON.stringify(header));
  const encClaims = b64urlStr(JSON.stringify(claims));
  const signingInput = `${encHeader}.${encClaims}`;
  const key = await importPrivateKey(pem);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${b64url(sig)}`;
}

async function importPrivateKey(pem) {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    "pkcs8", der.buffer, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
}
