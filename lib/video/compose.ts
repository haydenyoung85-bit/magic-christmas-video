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

const FONT_PATH = path.join(process.cwd(), "assets", "fonts", "MountainsofChristmas-Bold.ttf");
const MUSIC_PATH = path.join(process.cwd(), "assets", "music", "jingle-bells.m4a");

export interface ComposeOptions {
  inputPath: string;
  outputPath: string;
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
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
  const p = require("ffmpeg-static") as string | null;
  if (!p) throw new Error("ffmpeg-static has no binary for this platform; set FFMPEG_PATH");
  return p;
}

/** Builds one drawtext per line, centered, all sharing the same alpha/slide timing expressions. */
function textBlock(files: string[], size: number, centerY: number, extra: string): string[] {
  const lineH = Math.round(size * 1.12);
  const top = centerY - (lineH * files.length) / 2;
  return files.map((file, i) => {
    const y = Math.round(top + i * lineH);
    return (
      `drawtext=fontfile=${q(FONT_PATH)}:textfile=${q(file)}:expansion=none:fontsize=${size}` +
      `:fontcolor=0xFFF8E7:borderw=5:bordercolor=0xE0A526@0.55:shadowx=3:shadowy=3:shadowcolor=black@0.6` +
      `:x=(w-text_w)/2:${extra.replace("{Y}", String(y))}`
    );
  });
}

export async function composeGiftVideo(opts: ComposeOptions): Promise<void> {
  const bin = opts.ffmpegPath || defaultFfmpeg();
  const clip = await probeDuration(bin, opts.inputPath);
  const total = clip + HOLD_SECONDS;

  const greeting = layoutText(sanitizeOverlayText(greetingText(opts.names)) || "Merry Christmas!", GREETING_TIERS);
  const message = layoutText(sanitizeOverlayText(opts.message) || DEFAULT_MESSAGE, MESSAGE_TIERS);

  const dir = await mkdtemp(path.join(os.tmpdir(), "mcv-compose-"));
  try {
    const write = async (prefix: string, lines: string[]) =>
      Promise.all(
        lines.map(async (line, i) => {
          const f = path.join(dir, `${prefix}${i}.txt`);
          await writeFile(f, line, "utf8");
          return f;
        }),
      );
    const gFiles = await write("g", greeting.lines);
    const mFiles = await write("m", message.lines);

    // Greeting: fade in 0.5s with a slight upward slide, hold, fade out 0.4s.
    const gp = `min(1,max(0,(t-${GREETING_IN})/${GREETING_FADE_IN}))`;
    const gAlpha = `if(lt(t,${GREETING_OUT_AT}),${gp},max(0,(${GREETING_END}-t)/${GREETING_END - GREETING_OUT_AT}))`;
    const gExtra = `y='{Y}+44*pow(1-${gp},2)':alpha='${gAlpha}':enable='between(t,${GREETING_IN},${GREETING_END})'`;
    // Message: fade in over 0.6s starting just before the clip ends, stays to the end.
    const mStart = Math.max(0, clip - MESSAGE_LEAD);
    const mExtra = `y='{Y}':alpha='min(1,max(0,(t-${n(mStart)})/${MESSAGE_FADE_IN}))':enable='gte(t,${n(mStart)})'`;

    const draws = [
      ...textBlock(gFiles, greeting.size, Math.round(H * 0.22), gExtra),
      ...textBlock(mFiles, message.size, Math.round(H * 0.68), mExtra),
    ];

    // Blurred, darkened cover copy as background; the source fits on top uncropped.
    const video = [
      `[0:v]fps=${FPS},split=2[a][b]`,
      `[a]scale=144:256:force_original_aspect_ratio=increase,crop=144:256,gblur=sigma=4,scale=${W}:${H},eq=brightness=-0.12:saturation=0.9[bg]`,
      `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=bicubic,setsar=1[fg]`,
      `[bg][fg]overlay=(W-w)/2:(H-h)/2,tpad=stop_mode=clone:stop_duration=${HOLD_SECONDS},vignette=PI/5:eval=init,${draws.join(",")},format=yuv420p[v]`,
    ];
    const audio = `[1:a]atrim=0:${n(total)},asetpts=PTS-STARTPTS,afade=t=out:st=${n(total - MUSIC_FADE)}:d=${MUSIC_FADE},volume=0.8[a]`;

    const args = [
      "-hide_banner", "-y", "-loglevel", "error",
      "-i", opts.inputPath,
      "-stream_loop", "-1", "-i", MUSIC_PATH,
      "-filter_complex", [...video, audio].join(";"),
      "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-c:a", "aac", "-b:a", "128k",
      "-t", n(total),
      "-movflags", "+faststart",
      opts.outputPath,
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
