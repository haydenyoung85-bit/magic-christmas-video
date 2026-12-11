import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Node-only: spawns ffmpeg. Import from server code (API routes, scripts), never from client components.

const W = 720;
const H = 1280;
const FPS = 30;
const HOLD_SECONDS = 3.5;
const FALLBACK_DURATION = 5;
const MUSIC_FADE = 2.5;
const GREETING_IN = 0.4;
const GREETING_FADE_IN = 0.5;
const GREETING_OUT_AT = 3.2;
const GREETING_END = 3.6;
const MESSAGE_LEAD = 0.3;
const MESSAGE_FADE_IN = 0.6;
const DEFAULT_MESSAGE = "Merry Christmas! We love you";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const FONT_FAMILY = "Mountains of Christmas";
// libass sizes text by line cell height (win ascent + descent = 1.385 em for this font), not by em.
const ASS_SIZE_PER_EM = 1.385;
const MUSIC_PATH = path.join(process.cwd(), "assets", "music", "jingle-bells.m4a");

export interface ComposeOptions {
  inputPath: string;
  outputPath: string;
  /** When set, also writes a watermarked copy here from the same render pass (outputPath stays clean). */
  previewOutputPath?: string;
  names: string[];
  message: string;
  ffmpegPath?: string;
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

export function greetingText(names: string[]): string {
  const who = joinNames(names);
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

const GREETING_TIERS: Tier[] = [
  { size: 80, chars: 17, maxLines: 3 },
  { size: 68, chars: 20, maxLines: 3 },
  { size: 58, chars: 24, maxLines: 3 },
  { size: 50, chars: 28, maxLines: 4 },
];
const MESSAGE_TIERS: Tier[] = [
  { size: 68, chars: 20, maxLines: 3 },
  { size: 58, chars: 24, maxLines: 3 },
  { size: 50, chars: 28, maxLines: 4 },
  { size: 44, chars: 32, maxLines: 4 },
];

/** Single-quote a value for a filtergraph option. */
const q = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "'\\''").replace(/:/g, "\\:")}'`;
const n = (x: number) => x.toFixed(3);

function run(bin: string, args: string[]): Promise<{ code: number | null; stderr: string }> {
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

async function probeDuration(bin: string, inputPath: string): Promise<number> {
  try {
    const { stderr } = await run(bin, ["-hide_banner", "-i", inputPath]);
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
    if (m) {
      const d = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      if (d > 0.5 && isFinite(d)) return d;
    }
  } catch {
    // fall through
  }
  return FALLBACK_DURATION;
}

function defaultFfmpeg(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const p = require("ffmpeg-static") as string | null;
  if (!p) throw new Error("ffmpeg-static has no binary for this platform; set FFMPEG_PATH");
  return p;
}

function assTime(sec: number): string {
  const cs = Math.round(Math.max(0, sec) * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** Text is already sanitized to printable Latin; neutralize the few characters ASS treats specially. */
const assEscape = (t: string) => t.replace(/\\/g, "/").replace(/\{/g, "(").replace(/\}/g, ")");

interface Block {
  lines: string[];
  size: number;
  centerY: number;
  start: number;
  end: number;
  fadeIn: number;
  fadeOut: number;
  /** Pixels the text rises while fading in (0 = no slide). */
  slide: number;
}

/**
 * Builds an ASS subtitle file. One event per line, each centered on x = W/2, so the lines stay
 * centered and the line spacing is ours rather than the font's (very tall) default.
 * The bundled ffmpeg-static binary has libass but not drawtext, hence ASS instead of drawtext.
 */
function buildAss(blocks: Block[]): string {
  const head = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // Colours are &HAABBGGRR (alpha 00 = opaque): cream text, gold glow at 55%, black shadow at 60%.
    `Style: Gift,${FONT_FAMILY},80,&H00E7F8FF,&H00E7F8FF,&H7326A5E0,&H66000000,0,0,0,0,100,100,0,0,1,5,3,5,10,10,10,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const events = blocks.flatMap((b) => {
    const lineH = Math.round(b.size * 1.12);
    const top = b.centerY - (lineH * b.lines.length) / 2 + lineH / 2;
    return b.lines.map((line, i) => {
      const y = Math.round(top + i * lineH);
      const move = b.slide > 0 ? `\\move(${W / 2},${y + b.slide},${W / 2},${y},0,${Math.round(b.fadeIn * 1000)})` : `\\pos(${W / 2},${y})`;
      const tags = `{\\an5${move}\\fad(${Math.round(b.fadeIn * 1000)},${Math.round(b.fadeOut * 1000)})\\fs${Math.round(b.size * ASS_SIZE_PER_EM)}}`;
      return `Dialogue: 0,${assTime(b.start)},${assTime(b.end)},Gift,,0,0,0,,${tags}${assEscape(line)}`;
    });
  });
  return [...head, ...events, ""].join("\n");
}

const WATERMARK_TEXT = "PREVIEW  \u00b7  magicchristmasvideo.shop";

/**
 * Burned-in preview watermark: semi-transparent white text with a dark outline and shadow, tilted,
 * repeated down the frame so no crop or overlay can remove it. Rendered into the pixels by libass.
 */
function buildWatermarkAss(total: number): string {
  const head = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // White at ~35% see-through, dark outline, soft black shadow.
    `Style: Mark,${FONT_FAMILY},40,&H59FFFFFF,&H59FFFFFF,&H40000000,&H80000000,0,0,0,0,100,100,0,0,1,3,3,5,10,10,10,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const size = Math.round(40 * ASS_SIZE_PER_EM);
  const events = [0.2, 0.4, 0.6, 0.8].map(
    (f) =>
      `Dialogue: 9,${assTime(0)},${assTime(total + 1)},Mark,,0,0,0,,{\\an5\\pos(${W / 2},${Math.round(H * f)})\\frz28\\fs${size}}${assEscape(WATERMARK_TEXT)}`,
  );
  return [...head, ...events, ""].join("\n");
}

export async function composeGiftVideo(opts: ComposeOptions): Promise<void> {
  const bin = opts.ffmpegPath || defaultFfmpeg();
  const clip = await probeDuration(bin, opts.inputPath);
  const total = clip + HOLD_SECONDS;

  const greeting = layoutText(sanitizeOverlayText(greetingText(opts.names)) || "Merry Christmas!", GREETING_TIERS);
  const message = layoutText(sanitizeOverlayText(opts.message) || DEFAULT_MESSAGE, MESSAGE_TIERS);

  const dir = await mkdtemp(path.join(os.tmpdir(), "mcv-compose-"));
  try {
    const mStart = Math.max(0, clip - MESSAGE_LEAD);
    const assPath = path.join(dir, "text.ass");
    await writeFile(
      assPath,
      buildAss([
        // Greeting: fades in over 0.5s with a slight upward slide, out over 0.4s.
        { lines: greeting.lines, size: greeting.size, centerY: Math.round(H * 0.22), start: GREETING_IN, end: GREETING_END, fadeIn: GREETING_FADE_IN, fadeOut: GREETING_END - GREETING_OUT_AT, slide: 44 },
        // Message: fades in over 0.6s just before the clip ends and stays to the end.
        { lines: message.lines, size: message.size, centerY: Math.round(H * 0.68), start: mStart, end: total + 1, fadeIn: MESSAGE_FADE_IN, fadeOut: 0, slide: 0 },
      ]),
      "utf8",
    );

    const watermark = !!opts.previewOutputPath;
    const wmPath = path.join(dir, "watermark.ass");
    if (watermark) await writeFile(wmPath, buildWatermarkAss(total), "utf8");

    // Blurred, darkened cover copy as background; the source fits on top uncropped.
    const video = [
      `[0:v]fps=${FPS},split=2[a][b]`,
      `[a]scale=144:256:force_original_aspect_ratio=increase,crop=144:256,gblur=sigma=4,scale=${W}:${H},eq=brightness=-0.12:saturation=0.9[bg]`,
      `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=bicubic,setsar=1[fg]`,
      `[bg][fg]overlay=(W-w)/2:(H-h)/2,tpad=stop_mode=clone:stop_duration=${HOLD_SECONDS},vignette=PI/5:eval=init,ass=filename=${q(assPath)}:fontsdir=${q(FONT_DIR)},format=yuv420p${watermark ? "[vc]" : "[v]"}`,
    ];
    if (watermark) {
      video.push(`[vc]split=2[v][vp]`, `[vp]ass=filename=${q(wmPath)}:fontsdir=${q(FONT_DIR)},format=yuv420p[vw]`);
    }
    const audioChain = `[1:a]atrim=0:${n(total)},asetpts=PTS-STARTPTS,afade=t=out:st=${n(total - MUSIC_FADE)}:d=${MUSIC_FADE},volume=0.8`;
    const audio = watermark ? `${audioChain},asplit=2[a][aw]` : `${audioChain}[a]`;
    const encode = (crf: string) => [
      "-c:v", "libx264", "-preset", "veryfast", "-crf", crf, "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-c:a", "aac", "-b:a", "128k",
      "-t", n(total),
      "-movflags", "+faststart",
    ];

    const args = [
      "-hide_banner", "-y", "-loglevel", "error",
      "-i", opts.inputPath,
      "-stream_loop", "-1", "-i", MUSIC_PATH,
      "-filter_complex", [...video, audio].join(";"),
      "-map", "[v]", "-map", "[a]",
      ...encode("23"),
      opts.outputPath,
      ...(watermark ? ["-map", "[vw]", "-map", "[aw]", ...encode("26"), opts.previewOutputPath!] : []),
    ];
    const { code, stderr } = await run(bin, args);
    if (code !== 0) {
      const tail = stderr.trim().split("\n").slice(-8).join("\n");
      throw new Error(`ffmpeg exited with code ${code}: ${tail}`);
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
