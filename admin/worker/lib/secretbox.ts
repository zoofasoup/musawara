// AES-GCM encryption for the Meta token when stored in D1 (admin pastes it in settings).
// Key is derived from JWT_SECRET so no extra secret is needed.

async function getKey(secret: string, label = "meta-token:"): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(label + secret));
  return crypto.subtle.importKey("raw", material, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** Many values under one key: the key is derived once. A label keeps different kinds of data under different keys. */
export async function secretBox(secret: string, label: string) {
  const key = await getKey(secret, label);
  return {
    encrypt: (plaintext: string) => seal(key, plaintext),
    decrypt: (encoded: string) => open(key, encoded),
  };
}

export async function encryptString(secret: string, plaintext: string): Promise<string> {
  return seal(await getKey(secret), plaintext);
}

async function seal(key: CryptoKey, plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, new TextEncoder().encode(plaintext))
  );
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return btoa(String.fromCharCode(...out));
}

export async function decryptString(secret: string, encoded: string): Promise<string> {
  return open(await getKey(secret), encoded);
}

async function open(key: CryptoKey, encoded: string): Promise<string> {
  const buf = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: buf.slice(0, 12) as BufferSource },
    key,
    buf.slice(12) as BufferSource
  );
  return new TextDecoder().decode(pt);
}
