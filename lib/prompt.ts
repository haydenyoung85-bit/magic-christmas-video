export const BASE_PROMPT =
  "Gentle festive Christmas scene, the person in the photo waves and smiles, soft snow falling, warm Christmas lights, cozy atmosphere, 5-8 seconds, vertical 9:16.";

export const MAX_NAMES = 3;
export const MAX_NAME_LENGTH = 30;
export const MAX_MESSAGE_LENGTH = 120;

/** Remove quotes and control characters so user text cannot break the prompt. */
export function cleanText(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f"“”]/g, " ").replace(/\s+/g, " ").trim();
}

export function buildPrompt(input: { names?: string[]; message?: string }): string {
  const names = (input.names ?? []).map(cleanText).filter(Boolean).slice(0, MAX_NAMES);
  const message = cleanText(input.message ?? "").slice(0, MAX_MESSAGE_LENGTH);
  if (!names.length && !message) return BASE_PROMPT;
  const who = names.join(", ");
  const text = message || "Merry Christmas!";
  const target = who ? ` for ${who}` : "";
  return `${BASE_PROMPT} A greeting card style message appears${target}: "${text}".`;
}
