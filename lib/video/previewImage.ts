import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  ASS_SIZE_PER_EM,
  FONT_DIR,
  FONT_FAMILY,
  GREETING_TIERS,
  assEscape,
  defaultFfmpeg,
  greetingText,
  layoutText,
  q,
  run,
  sanitizeOverlayText,
} from "./compose";

// Node-only: spawns ffmpeg. Renders the free still preview: cartoon + greeting + diagonal watermark.

const W = 720;
const H = 1280;
const WATERMARK = "PREVIEW  \u2022  magicchristmasvideo.shop";

/** Downscale any photo to fit inside max x max and re-encode as JPEG (smaller, faster, cheaper upload). */
export async function downscalePhoto(inputPath: string, outputPath: string, max = 1024, ffmpegPath?: string): Promise<void> {
  const bin = ffmpegPath || defaultFfmpeg();
  const { code, stderr } = await run(bin, [
    "-hide_banner", "-y", "-loglevel", "error",
    "-i", inputPath,
    "-vf", `scale='min(${max},iw)':'min(${max},ih)':force_original_aspect_ratio=decrease:flags=lanczos,format=yuvj420p`,
    "-frames:v", "1", "-q:v", "3",
    outputPath,
  ]);
  if (code !== 0) throw new Error(`ffmpeg downscale failed (${code}): ${stderr.trim().split("\n").slice(-4).join("\n")}`);
}

function buildPreviewAss(names: string[], locale: "en" | "es" | "pt-br" = "en", watermark = true, markText = WATERMARK): string {
  const greeting = layoutText(sanitizeOverlayText(greetingText(names, locale)) || (locale === "es" ? "Feliz Navidad!" : locale === "pt-br" ? "Feliz Natal!" : "Merry Christmas!"), GREETING_TIERS);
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
    // Same look as the video greeting: cream text, gold glow, soft black shadow.
    `Style: Gift,${FONT_FAMILY},80,&H00E7F8FF,&H00E7F8FF,&H7326A5E0,&H66000000,0,0,0,0,100,100,0,0,1,5,3,5,10,10,10,1`,
    // Watermark: white at ~34% with a subtle dark outline so faces stay clear while preventing free grabs.
    `Style: Mark,${FONT_FAMILY},60,&HA8FFFFFF,&HA8FFFFFF,&HC8000000,&HFF000000,1,0,0,0,100,100,2,0,1,1.5,0,5,0,0,0,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const events: string[] = [];
  // Diagonal watermark rows across the whole image, rotated ~30 degrees.
  const markSize = Math.round(40 * ASS_SIZE_PER_EM);
  for (let i = -2; watermark && i <= 7; i++) {
    const y = Math.round(i * 240);
    const x = i % 2 === 0 ? W / 2 : W / 2 - 160;
    events.push(`Dialogue: 0,0:00:00.00,0:00:10.00,Mark,,0,0,0,,{\\an5\\pos(${x},${y})\\frz30\\fs${markSize}}${markText}     ${markText}`);
  }
  // Greeting on top (drawn after the watermark so it stays crisp).
  const lineH = Math.round(greeting.size * 1.12);
  const centerY = Math.round(H * 0.12);
  const top = centerY - (lineH * greeting.lines.length) / 2 + lineH / 2;
  greeting.lines.forEach((line, i) => {
    const y = Math.round(top + i * lineH);
    events.push(`Dialogue: 1,0:00:00.00,0:00:10.00,Gift,,0,0,0,,{\\an5\\pos(${W / 2},${y})\\fs${Math.round(greeting.size * ASS_SIZE_PER_EM)}}${assEscape(line)}`);
  });
  return [...head, ...events, ""].join("\n");
}

/** Cartoon still -> 720x1280 JPEG with "Merry Christmas, {names}!" and a diagonal PREVIEW watermark. */
export async function renderWatermarkedPreview(opts: { inputPath: string; outputPath: string; names: string[]; locale?: "en" | "es" | "pt-br"; /** false = clean greeting photo (paid photo-only product). */ watermark?: boolean; ffmpegPath?: string; watermarkText?: string }): Promise<void> {
  const bin = opts.ffmpegPath || defaultFfmpeg();
  const dir = await mkdtemp(path.join(os.tmpdir(), "mcv-preview-"));
  try {
    const assPath = path.join(dir, "preview.ass");
    await writeFile(assPath, buildPreviewAss(opts.names, opts.locale, opts.watermark !== false, opts.watermarkText?.trim() || undefined), "utf8");
    const vf = [
      `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},setsar=1`,
      `ass=filename=${q(assPath)}:fontsdir=${q(FONT_DIR)}`,
      "format=yuvj420p",
    ].join(",");
    const { code, stderr } = await run(bin, [
      "-hide_banner", "-y", "-loglevel", "error",
      "-i", opts.inputPath,
      "-vf", vf,
      "-frames:v", "1", "-q:v", opts.watermark === false ? "2" : "3",
      opts.outputPath,
    ]);
    if (code !== 0) throw new Error(`ffmpeg preview failed (${code}): ${stderr.trim().split("\n").slice(-6).join("\n")}`);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
