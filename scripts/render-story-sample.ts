// Renders a sample story film and its free preview from the bundled photo + clip. No AI calls.
// Usage: FFMPEG_PATH=/usr/bin/ffmpeg npx tsx scripts/render-story-sample.ts [outDir]
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { composeStoryFilm } from "../lib/video/story";
import { defaultFfmpeg, run } from "../lib/video/compose";

const photo = path.join(process.cwd(), "public/samples/sample-family.jpg");
const clip = path.join(process.cwd(), "public/examples/source-1.mp4");
const outDir = process.argv[2] || "/opt/cursor/artifacts";

function probe(file: string): Promise<string> {
  const bin = defaultFfmpeg();
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ["-hide_banner", "-i", file], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", () => {
      const m = /Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/.exec(err);
      const s = /Video:\s*(\S+)/.exec(err);
      const size = /(\d{2,4}x\d{2,4})/.exec(err);
      if (!m) reject(new Error(err.slice(-400)));
      else resolve(`${m[1]} ${size?.[1] ?? ""} ${s?.[1] ?? ""}`.trim());
    });
  });
}

(async () => {
  await mkdir(outDir, { recursive: true });
  const cartoon = path.join(outDir, "story-cartoon-still.jpg");
  const bin = defaultFfmpeg();
  const grabbed = await run(bin, ["-hide_banner", "-y", "-loglevel", "error", "-ss", "0.5", "-i", clip, "-frames:v", "1", cartoon]);
  if (grabbed.code !== 0) throw new Error(grabbed.stderr);
  const full = path.join(outDir, "story-film-sample.mp4");
  const prev = path.join(outDir, "story-preview-sample.mp4");
  const t0 = Date.now();
  await composeStoryFilm({
    inputPath: clip,
    photoPath: photo,
    cartoonPath: cartoon,
    outputPath: full,
    names: ["Emma"],
    message: "We love you",
    locale: "en",
  });
  const fullSec = (Date.now() - t0) / 1000;
  const t1 = Date.now();
  await composeStoryFilm({
    inputPath: clip,
    photoPath: photo,
    cartoonPath: cartoon,
    outputPath: prev,
    names: ["Emma"],
    message: "We love you",
    locale: "en",
    preview: true,
  });
  const prevSec = (Date.now() - t1) / 1000;
  console.log("FULL", fullSec.toFixed(2) + "s render", await probe(full), full);
  console.log("PREVIEW", prevSec.toFixed(2) + "s render", await probe(prev), prev);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
