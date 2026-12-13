// Renders the built-in sample previews shown by "Testar com foto de exemplo" (zero Replicate cost).
// Run: npx tsx scripts/render-sample-previews.ts   (input: clean first frame of example-2.mp4)
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { renderWatermarkedPreview } from "../lib/video/previewImage";

const SRC = process.argv[2] || "/tmp/ex2_0.jpg";
const OUT = path.join(process.cwd(), "public", "samples");
const items = [
  { locale: "en" as const, names: ["Our Family"], mark: "SAMPLE  \u2022  magicchristmasvideo.shop" },
  { locale: "es" as const, names: ["Nuestra Familia"], mark: "EJEMPLO  \u2022  magicchristmasvideo.shop" },
  { locale: "pt-br" as const, names: ["Nossa Família"], mark: "EXEMPLO  \u2022  magicchristmasvideo.shop" },
];
(async () => {
  await mkdir(OUT, { recursive: true });
  for (const it of items) {
    await renderWatermarkedPreview({ inputPath: SRC, outputPath: path.join(OUT, `sample-preview-${it.locale}.jpg`), names: it.names, locale: it.locale, watermarkText: it.mark });
    console.log("ok", it.locale);
  }
})();
