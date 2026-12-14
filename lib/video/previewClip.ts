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

// Node-only: spawns ffmpeg. Renders the free moving preview: the first 3.5 seconds of the
// customer's exact paid Seedance clip, muted, with a burned-in diagonal watermark + greeting.
// The clean full clip never reaches the browser before payment.

const W = 720;
const H = 1280;
export const PREVIEW_CLIP_SECONDS = 3.5;

const MARK: Record<"en" | "es" | "pt-br" | "de", string> = {
  en: "PREVIEW",
  es: "VISTA PREVIA",
  "pt-br": "PRÉVIA",
  de: "VORSCHAU",
};

function buildClipAss(names: string[], locale: "en" | "es" | "pt-br" | "de"): string {
  const greeting = layoutText(
    sanitizeOverlayText(greetingText(names, locale)) ||
      (locale === "es" ? "Feliz Navidad!" : locale === "pt-br" ? "Feliz Natal!" : locale === "de" ? "Frohe Weihnachten!" : "Merry Christmas!"),
    GREETING_TIERS,
  );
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
    // Greeting: same look as the poster preview and the paid video.
    `Style: Gift,${FONT_FAMILY},80,&H00E7F8FF,&H00E7F8FF,&H7326A5E0,&H66000000,0,0,0,0,100,100,0,0,1,5,3,5,10,10,10,1`,
    // Diagonal watermark: semi-transparent white, dark outline, readable over any scene.
    `Style: Mark,${FONT_FAMILY},64,&H59FFFFFF,&H59FFFFFF,&H80000000,&H80000000,1,0,0,0,100,100,6,0,1,3,0,5,10,10,10,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const events: string[] = [];
  // Three diagonal watermark lines across the frame (burned in, not a CSS overlay).
  const mark = MARK[locale];
  for (const y of [H * 0.34, H * 0.52, H * 0.7]) {
    events.push(
      `Dialogue: 0,0:00:00.00,0:00:10.00,Mark,,0,0,0,,{\\an5\\pos(${W / 2},${Math.round(y)})\\frz18\\fs${Math.round(58 * ASS_SIZE_PER_EM)}}${assEscape(mark)}`,
    );
  }
  // Greeting on top (drawn after the watermark so it stays crisp).
  const lineH = Math.round(greeting.size * 1.12);
  const centerY = Math.round(H * 0.12);
  const top = centerY - (lineH * greeting.lines.length) / 2 + lineH / 2;
  greeting.lines.forEach((line, i) => {
    const y = Math.round(top + i * lineH);
    events.push(
      `Dialogue: 1,0:00:00.00,0:00:10.00,Gift,,0,0,0,,{\\an5\\pos(${W / 2},${y})\\fs${Math.round(greeting.size * ASS_SIZE_PER_EM)}}${assEscape(line)}`,
    );
  });
  return [...head, ...events, ""].join("\n");
}

/** Clean 5s clip -> muted 3.5s watermarked preview MP4 (720x1280, faststart for instant phone playback). */
export async function renderWatermarkedClip(opts: {
  inputPath: string;
  outputPath: string;
  names: string[];
  locale?: "en" | "es" | "pt-br" | "de";
  ffmpegPath?: string;
}): Promise<void> {
  const bin = opts.ffmpegPath || defaultFfmpeg();
  const dir = await mkdtemp(path.join(os.tmpdir(), "mcv-clip-"));
  try {
    const assPath = path.join(dir, "clip.ass");
    await writeFile(assPath, buildClipAss(opts.names, opts.locale ?? "en"), "utf8");
    const vf = [
      "fps=30",
      `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=bicubic,crop=${W}:${H},setsar=1`,
      `ass=filename=${q(assPath)}:fontsdir=${q(FONT_DIR)}`,
      "format=yuv420p",
    ].join(",");
    const { code, stderr } = await run(bin, [
      "-hide_banner", "-y", "-loglevel", "error",
      "-i", opts.inputPath,
      "-t", String(PREVIEW_CLIP_SECONDS),
      "-vf", vf,
      "-an",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-r", "30",
      "-movflags", "+faststart",
      opts.outputPath,
    ]);
    if (code !== 0) throw new Error(`ffmpeg preview clip failed (${code}): ${stderr.trim().split("\n").slice(-6).join("\n")}`);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
