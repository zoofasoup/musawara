// The match keys of one sale (SHA-256 of phone, email, first and last name) kept so a saved sale can be sent to Meta later without
// uploading the file again. Stored only encrypted, under their own key label: a hash of a phone number can be guessed, so the database
// never holds them readable. They are not part of any answer the API gives.

import { secretBox } from "./secretbox";

const HEX64 = /^[a-f0-9]{64}$/;
const KEYS = ["ph", "em", "fn", "ln"] as const;
export type Contact = Partial<Record<(typeof KEYS)[number], string>>;

export const contactBox = (secret: string) => secretBox(secret, "sale-contact:");
type Box = Awaited<ReturnType<typeof contactBox>>;

/** True for an object whose keys are ph / em / fn / ln and whose values are SHA-256 hex. Anything else is refused, never stored. */
export function validContact(c: unknown): c is Contact {
  return Boolean(c) && typeof c === "object" && !Array.isArray(c) && Object.entries(c as object).every(([k, v]) => (KEYS as readonly string[]).includes(k) && typeof v === "string" && HEX64.test(v));
}

export async function sealContact(box: Box, c: Contact | null | undefined): Promise<string | null> {
  const kept = Object.fromEntries(KEYS.filter((k) => c?.[k]).map((k) => [k, c![k]]));
  return Object.keys(kept).length ? box.encrypt(JSON.stringify(kept)) : null;
}

/** Null when nothing is stored or it cannot be read (a changed JWT_SECRET): the sale then simply waits for the next sync. */
export async function openContact(box: Box, enc: string | null | undefined): Promise<Contact | null> {
  if (!enc) return null;
  try {
    const c = JSON.parse(await box.decrypt(enc));
    return validContact(c) ? c : null;
  } catch {
    return null;
  }
}
