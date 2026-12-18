/**
 * Public identity of this single private Christmas group.
 * Safe to import in both client and server code — contains no secrets.
 */
export const GROUP_NAME = "Aliyan maar and Aliyathikal";
export const PRODUCT_NAME = "Christmas Friend 2026";

/**
 * Shared name policy: Unicode NFKC normalisation, invisible/control characters
 * removed, whitespace collapsed, and trimmed. Used before duplicate checks so
 * "  Rahul   K " and "rahul k" cannot create two seats for one person.
 */
export function normaliseDisplayName(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Case-insensitive duplicate-detection key derived from the display name. */
export function participantNameKey(value: string): string {
  return normaliseDisplayName(value).toLocaleLowerCase("en");
}
