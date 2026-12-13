// Renders the built-in sample previews shown by "Testar com foto de exemplo" (zero Replicate cost).
// Run: npx tsx scripts/render-sample-previews.ts   (input: clean first frame of example-2.mp4)
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { renderWatermarkedPreview } from "../lib/video/previewImage";

const SRC = process.argv[2] || "/tmp/ex2_0.jpg";
const OUT = path.join(process.cwd(), "public", "samples");
// Optional 3rd arg limits the run to one locale (e.g. "de") so existing samples are not re-rendered.
const ONLY = process.argv[3];
const items = [
  { locale: "en" as const, names: ["Our Family"], mark: "" },
  { locale: "es" as const, names: ["Nuestra Familia"], mark: "" },
  { locale: "pt-br" as const, names: ["Nossa Família"], mark: "" },
  { locale: "de" as const, names: ["Familie Schmidt"], mark: "" },
];
(async () => {
  await mkdir(OUT, { recursive: true });
  for (const it of items.filter((x) => !ONLY || x.locale === ONLY)) {
    await renderWatermarkedPreview({ inputPath: SRC, outputPath: path.join(OUT, `sample-preview-${it.locale}.jpg`), names: it.names, locale: it.locale, watermarkText: it.mark || undefined });
    console.log("ok", it.locale);
  }
})();
