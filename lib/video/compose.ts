import { spawn } from "node:child_process";
import path from "node:path";

// Node-only: spawns ffmpeg. Import from server code (API routes, scripts), never from client components.

export const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
export const FONT_FAMILY = "Mountains of Christmas";
// libass sizes text by line cell height (win ascent + descent = 1.385 em for this font), not by em.
export const ASS_SIZE_PER_EM = 1.385;

export interface ComposeOptions {
  inputPath: string;
  outputPath: string;
  names: string[];
  message: string;
  /** "es" writes "Feliz Navidad, {names}!" instead of "Merry Christmas, {names}!". */
  locale?: "en" | "es" | "pt-br" | "de";
  ffmpegPath?: string;
  /** Original customer photo. The story film zooms in on it before the cartoon. */
  photoPath?: string;
  /** Cartoon still. Panned just before the AI clip. Falls back to the photo, then a frame of the clip. */
  cartoonPath?: string;
  /** Free preview: first 11 seconds, watermarked, ending as the cartoon pan starts. No dedication, ending, or music. */
  preview?: boolean;
}

/** Keep basic Latin, Latin-1 and a few typographic marks the font has; drop emoji, hearts, etc. */
export function sanitizeOverlayText(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\u0020-\u007e\u00a1-\u00ff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function joinNames(names: string[]): string {
  const list = names.map(sanitizeOverlayText).filter(Boolean);
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} & ${list[list.length - 1]}`;
}

export function greetingText(names: string[], locale: "en" | "es" | "pt-br" | "de" = "en"): string {
  const who = joinNames(names);
  if (locale === "es") return who ? `Feliz Navidad, ${who}!` : "Feliz Navidad!";
  if (locale === "pt-br") return who ? `Feliz Natal, ${who}!` : "Feliz Natal!";
  if (locale === "de") return who ? `Frohe Weihnachten, ${who}!` : "Frohe Weihnachten!";
  return who ? `Merry Christmas, ${who}!` : "Merry Christmas!";
}

function wrapLines(text: string, maxChars: number): string[] {
  const greedy = wrapGreedy(text, maxChars);
  if (greedy.length < 2) return greedy;
  // Prefer a two-line split right after sentence punctuation ("Merry Christmas! / We love you").
  if (greedy.length === 2) {
    const m = [...text.matchAll(/[.!?,]\s/g)].map((x) => (x.index ?? 0) + 1);
    const best = m
      .map((i) => [text.slice(0, i).trim(), text.slice(i).trim()])
      .filter(([a, b]) => a.length <= maxChars && b.length <= maxChars && a && b)
      .sort((x, y) => Math.abs(x[0].length - x[1].length) - Math.abs(y[0].length - y[1].length))[0];
    if (best) return best;
  }
  // Otherwise balance: shrink the width while the line count stays the same.
  let lines = greedy;
  for (let w = maxChars - 1; w >= 8; w--) {
    const t = wrapGreedy(text, w);
    if (t.length !== greedy.length) break;
    lines = t;
  }
  return lines;
}

function wrapGreedy(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(" ")) {
    while (word.length > maxChars) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += " " + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface Tier {
  size: number;
  chars: number;
  maxLines: number;
}

/** Pick the biggest tier whose wrapped text fits; the last tier truncates if it still does not. */
export function layoutText(text: string, tiers: Tier[]): { lines: string[]; size: number } {
  for (const t of tiers) {
    const lines = wrapLines(text, t.chars);
    if (lines.length <= t.maxLines) return { lines, size: t.size };
  }
  const t = tiers[tiers.length - 1];
  const lines = wrapLines(text, t.chars).slice(0, t.maxLines);
  const last = lines[lines.length - 1];
  lines[lines.length - 1] = last.slice(0, Math.max(0, t.chars - 3)).trimEnd() + "...";
  return { lines, size: t.size };
}

export const GREETING_TIERS: Tier[] = [
  { size: 80, chars: 17, maxLines: 3 },
  { size: 68, chars: 20, maxLines: 3 },
  { size: 58, chars: 24, maxLines: 3 },
  { size: 50, chars: 28, maxLines: 4 },
];
/** Single-quote a value for a filtergraph option. */
export const q = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "'\\''").replace(/:/g, "\\:")}'`;

export function run(bin: string, args: string[]): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    p.stderr.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > 20000) stderr = stderr.slice(-10000);
    });
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, stderr }));
  });
}

export function defaultFfmpeg(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const p = require("ffmpeg-static") as string | null;
  if (!p) throw new Error("ffmpeg-static has no binary for this platform; set FFMPEG_PATH");
  return p;
}

/** Text is already sanitized to printable Latin; neutralize the few characters ASS treats specially. */
export const assEscape = (t: string) => t.replace(/\\/g, "/").replace(/\{/g, "(").replace(/\}/g, ")");

export async function composeGiftVideo(opts: ComposeOptions): Promise<void> {
  // Paid films are the 35–45s story cut around this one clip. Preview renders the opening only.
  const { composeStoryFilm } = await import("./story");
  return composeStoryFilm(opts);
}
