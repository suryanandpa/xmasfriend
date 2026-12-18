/** Initials for avatar chips and list cards. */
export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.charAt(0) ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/** First word of a name, used for warm greetings. */
export function firstNameFor(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
