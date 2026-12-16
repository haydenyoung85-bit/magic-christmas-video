import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  ASS_SIZE_PER_EM,
  FONT_DIR,
  FONT_FAMILY,
  assEscape,
  defaultFfmpeg,
  greetingText,
  joinNames,
  layoutText,
  q,
  run,
  sanitizeOverlayText,
  type ComposeOptions,
} from "./compose";

// 720x1280 story film assembled around ONE existing AI clip. No extra model calls.
// Full cut (paid): title → photo zoom → cartoon pan → AI clip → dedication → greeting → poster.
// Free preview: the first 11s only (title + photo zoom, cut as the cartoon pan begins),
// with a light diagonal watermark. Dedication and ending are never in that file.

const W = 720;
const H = 1280;
const FPS = 30;
export const STORY_PREVIEW_SECONDS = 11;
const TITLE_S = 4;
const PHOTO_S = 6.2;
const CARTOON_S = 6;
const DED_S = 6;
const GREET_S = 5.3;
const POSTER_S = 5.5;
const MUSIC_FADE = 2.5;

const CREAM = "0xFFF6E8";
const GOLD = "0xC4A35A";

type Locale = "en" | "es" | "pt-br" | "de";

const MARK: Record<Locale, string> = {
  en: "PREVIEW",
  es: "VISTA PREVIA",
  "pt-br": "PREVIA",
  de: "VORSCHAU",
};

const TITLE: Record<Locale, (name: string) => string> = {
  en: (name) => (name ? `A Christmas film for ${name}` : "A Christmas film"),
  es: (name) => (name ? `Una pel\u00edcula de Navidad para ${name}` : "Una pel\u00edcula de Navidad"),
  "pt-br": (name) => (name ? `Um filme de Natal para ${name}` : "Um filme de Natal"),
  de: (name) => (name ? `Ein Weihnachtsfilm f\u00fcr ${name}` : "Ein Weihnachtsfilm"),
};

const DEFAULT_DED: Record<Locale, string> = {
  en: "Merry Christmas! We love you",
  es: "\u00a1Feliz Navidad! Te queremos",
  "pt-br": "Feliz Natal! Amamos voc\u00ea",
  de: "Frohe Weihnachten! Wir haben euch lieb",
};

const n = (x: number) => x.toFixed(3);
const frames = (sec: number) => Math.max(1, Math.round(sec * FPS));

export function filmTitle(names: string[], locale: Locale = "en"): string {
  return TITLE[locale](joinNames(names));
}

interface Plan {
  title: number;
  photo: number;
  cartoon: number;
  clip: number;
  ded: number;
  greet: number;
  poster: number;
  total: number;
}

/** Hold lengths that keep a typical 5–6s clip inside 35–45s. The clip is trimmed only if it would blow past 45s. */
export function planStory(clipDur: number): Plan {
  const title = TITLE_S;
  const photo = PHOTO_S;
  let cartoon = CARTOON_S;
  let ded = DED_S;
  let greet = GREET_S;
  let poster = POSTER_S;
  let clip = Math.max(0.8, clipDur);
  const sum = () => title + photo + cartoon + clip + ded + greet + poster;
  let over = sum() - 44.5;
  const shrink = (cur: number, min: number) => {
    if (over <= 0) return cur;
    const cut = Math.min(over, cur - min);
    over -= Math.max(0, cut);
    return cur - Math.max(0, cut);
  };
  if (over > 0) {
    poster = shrink(poster, 4);
    greet = shrink(greet, 4);
    ded = shrink(ded, 4.5);
    cartoon = shrink(cartoon, 4.5);
  }
  if (over > 0) clip = Math.max(4, clip - over);
  let total = sum();
  if (total < 35) {
    poster += 35 - total;
    total = 35;
  }
  return { title, photo, cartoon, clip, ded, greet, poster, total };
}

function assTime(sec: number): string {
  const cs = Math.round(Math.max(0, sec) * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

interface LineBlock {
  lines: string[];
  size: number;
  centerY: number;
  start: number;
  end: number;
  fadeIn: number;
  fadeOut: number;
  /** Berry title vs pine dedication. */
  tone: "berry" | "pine";
}

function buildStoryAss(blocks: LineBlock[], watermark: boolean, locale: Locale, until: number): string {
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
    // Light cards: berry / pine ink, soft gold edge. No black glow.
    `Style: Berry,${FONT_FAMILY},72,&H001712B3,&H001712B3,&H00E8F0FF,&H00000000,0,0,0,0,100,100,0,0,1,3,0,5,36,36,36,1`,
    `Style: Pine,${FONT_FAMILY},64,&H00335B16,&H00335B16,&H00E8F0FF,&H00000000,0,0,0,0,100,100,0,0,1,3,0,5,36,36,36,1`,
    // Light diagonal watermark (alpha AA ≈ 67% transparent).
    `Style: Mark,${FONT_FAMILY},40,&HC8FFFFFF,&HC8FFFFFF,&H88553322,&H00000000,0,0,0,0,100,100,1,0,1,1,0,5,10,10,10,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const events: string[] = [];
  if (watermark) {
    const mark = MARK[locale];
    for (const y of [H * 0.3, H * 0.5, H * 0.7]) {
      events.push(
        `Dialogue: 0,${assTime(0)},${assTime(until + 1)},Mark,,0,0,0,,{\\an5\\pos(${W / 2},${Math.round(y)})\\frz-24\\fs${Math.round(34 * ASS_SIZE_PER_EM)}}${assEscape(mark)}`,
      );
    }
  }
  for (const b of blocks) {
    const lineH = Math.round(b.size * 1.15);
    const top = b.centerY - (lineH * b.lines.length) / 2 + lineH / 2;
    const style = b.tone === "pine" ? "Pine" : "Berry";
    b.lines.forEach((line, i) => {
      const y = Math.round(top + i * lineH);
      const tags = `{\\an5\\pos(${W / 2},${y})\\fad(${Math.round(b.fadeIn * 1000)},${Math.round(b.fadeOut * 1000)})\\fs${Math.round(b.size * ASS_SIZE_PER_EM)}}`;
      events.push(`Dialogue: 1,${assTime(b.start)},${assTime(b.end)},${style},,0,0,0,,${tags}${assEscape(line)}`);
    });
  }
  return [...head, ...events, ""].join("\n");
}

async function grabFrame(bin: string, video: string, dest: string): Promise<void> {
  const { code, stderr } = await run(bin, ["-hide_banner", "-y", "-loglevel", "error", "-ss", "0.4", "-i", video, "-frames:v", "1", dest]);
  if (code !== 0) throw new Error(`could not read a still from the clip: ${stderr.trim().split("\n").slice(-4).join(" ")}`);
}

async function probe(bin: string, input: string): Promise<number> {
  const { stderr } = await run(bin, ["-hide_banner", "-i", input]);
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  if (!m) return 5;
  const d = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return d > 0.4 && isFinite(d) ? d : 5;
}

const TIERS = [
  { size: 68, chars: 16, maxLines: 3 },
  { size: 58, chars: 18, maxLines: 3 },
  { size: 48, chars: 22, maxLines: 4 },
  { size: 40, chars: 26, maxLines: 4 },
];

/**
 * Paid story film, or (opts.preview) the watermarked 11s opening.
 * photoPath / cartoonPath are stills. inputPath is the existing AI clip (ignored for the preview cut).
 */
export async function composeStoryFilm(opts: ComposeOptions): Promise<void> {
  const bin = opts.ffmpegPath || defaultFfmpeg();
  const locale: Locale = opts.locale ?? "en";
  const preview = opts.preview === true;
  const dir = await mkdtemp(path.join(os.tmpdir(), "mcv-story-"));
  try {
    let photo = opts.photoPath;
    let cartoon = opts.cartoonPath;
    if (!photo) {
      photo = path.join(dir, "from-clip.jpg");
      await grabFrame(bin, opts.inputPath, photo);
    }
    if (!cartoon) cartoon = photo;

    const clipDur = preview ? 0 : await probe(bin, opts.inputPath);
    const plan = planStory(clipDur || 5);
    const cartoonOut = preview ? Math.max(0.4, STORY_PREVIEW_SECONDS - plan.title - plan.photo) : plan.cartoon;
    const total = preview ? plan.title + plan.photo + cartoonOut : plan.total;

    const title = layoutText(sanitizeOverlayText(filmTitle(opts.names, locale)), TIERS);
    const dedText = sanitizeOverlayText(opts.message) || DEFAULT_DED[locale];
    const dedication = layoutText(dedText, TIERS);
    const greet = layoutText(sanitizeOverlayText(greetingText(opts.names, locale)) || DEFAULT_DED[locale], TIERS);

    let t = 0;
    const titleAt = t;
    t += plan.title;
    t += plan.photo;
    t += preview ? cartoonOut : plan.cartoon;
    if (!preview) t += plan.clip;
    const dedAt = t;
    if (!preview) t += plan.ded;
    const greetAt = t;
    if (!preview) t += plan.greet;
    const posterAt = t;

    // Preview never schedules dedication, greeting, or poster — those lines cannot appear even if the cut runs long.
    const blocks: LineBlock[] = [
      { lines: title.lines, size: title.size, centerY: Math.round(H * 0.4), start: titleAt + 0.25, end: titleAt + plan.title - 0.05, fadeIn: 0.35, fadeOut: 0.2, tone: "berry" },
    ];
    if (!preview) {
      blocks.push(
        { lines: dedication.lines, size: dedication.size, centerY: Math.round(H * 0.48), start: dedAt + 0.35, end: dedAt + plan.ded - 0.05, fadeIn: 0.7, fadeOut: 0.25, tone: "pine" },
        { lines: greet.lines, size: greet.size, centerY: Math.round(H * 0.46), start: greetAt + 0.25, end: greetAt + plan.greet - 0.05, fadeIn: 0.45, fadeOut: 0.25, tone: "berry" },
        { lines: title.lines, size: Math.min(title.size, 46), centerY: Math.round(H * 0.93), start: posterAt + 0.3, end: total + 0.2, fadeIn: 0.4, fadeOut: 0, tone: "berry" },
      );
    }
    const assPath = path.join(dir, "story.ass");
    await writeFile(assPath, buildStoryAss(blocks, preview, locale, total), "utf8");

    const photoChain = (tag: string, dur: number, zoomIn: boolean) => {
      const f = frames(dur);
      // Commas inside min() are escaped so the filtergraph splitter does not see them.
      const z = zoomIn ? `min(1.15\\,1+0.0008*on)` : `max(1.02\\,1.18-0.16*on/${f})`;
      const x = zoomIn ? `iw/2-(iw/zoom/2)` : `(iw-iw/zoom)*on/${f}`;
      const y = zoomIn ? `ih/2-(ih/zoom/2)` : `(ih-ih/zoom)*0.28`;
      return `[${tag}]scale=960:1700:force_original_aspect_ratio=increase,crop=960:1700,zoompan=z='${z}':x='${x}':y='${y}':d=${f}:s=${W}x${H}:fps=${FPS},fps=${FPS},format=yuv420p,setsar=1,trim=duration=${n(dur)},setpts=PTS-STARTPTS`;
    };

    const chains: string[] = [
      `color=c=${CREAM}:s=${W}x${H}:r=${FPS}:d=${n(plan.title)},drawbox=x=64:y=700:w=592:h=8:color=${GOLD}:t=fill,format=yuv420p,setsar=1,fps=${FPS}[title]`,
      `${photoChain("0:v", plan.photo, true)}[photo]`,
      `${photoChain("1:v", cartoonOut, false)}[cartoon]`,
    ];
    const parts = ["[title]", "[photo]", "[cartoon]"];
    if (!preview) {
      chains.push(
        `[2:v]fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=bicubic,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${CREAM},setsar=1,format=yuv420p,trim=duration=${n(plan.clip)},setpts=PTS-STARTPTS[clip]`,
        `color=c=${CREAM}:s=${W}x${H}:r=${FPS}:d=${n(plan.ded)},format=yuv420p,setsar=1[ded]`,
        `color=c=0xFFF8EC:s=${W}x${H}:r=${FPS}:d=${n(plan.greet)},drawbox=x=48:y=48:w=${W - 96}:h=${H - 96}:color=${GOLD}:t=8,format=yuv420p,setsar=1[greet]`,
        `[1:v]scale=620:1040:force_original_aspect_ratio=increase,crop=620:1040,pad=${W}:${H}:50:70:color=${CREAM},drawbox=x=36:y=56:w=648:h=1080:color=${GOLD}:t=10,fps=${FPS},format=yuv420p,setsar=1,trim=duration=${n(plan.poster)},setpts=PTS-STARTPTS[poster]`,
      );
      parts.push("[clip]", "[ded]", "[greet]", "[poster]");
    }
    chains.push(
      `${parts.join("")}concat=n=${parts.length}:v=1:a=0,ass=filename=${q(assPath)}:fontsdir=${q(FONT_DIR)},format=yuv420p[v]`,
    );
    if (!preview) {
      chains.push(`[3:a]atrim=0:${n(total)},asetpts=PTS-STARTPTS,afade=t=out:st=${n(Math.max(0, total - MUSIC_FADE))}:d=${MUSIC_FADE},volume=0.8[a]`);
    }

    const music = path.join(process.cwd(), "assets", "music", "jingle-bells.m4a");
    const args = [
      "-hide_banner", "-y", "-loglevel", "error",
      "-framerate", "1", "-loop", "1", "-t", "1", "-i", photo,
      "-framerate", "1", "-loop", "1", "-t", "1", "-i", cartoon,
    ];
    if (!preview) {
      args.push("-i", opts.inputPath, "-stream_loop", "-1", "-i", music);
    }
    args.push(
      "-filter_complex", chains.join(";"),
      "-map", "[v]",
    );
    if (!preview) args.push("-map", "[a]", "-c:a", "aac", "-b:a", "128k");
    else args.push("-an");
    args.push(
      "-c:v", "libx264", "-preset", "veryfast", "-crf", preview ? "26" : "23",
      "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-t", n(total),
      "-movflags", "+faststart",
      opts.outputPath,
    );
    const { code, stderr } = await run(bin, args);
    if (code !== 0) {
      throw new Error(`ffmpeg story exited ${code}: ${stderr.trim().split("\n").slice(-10).join("\n")}`);
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
