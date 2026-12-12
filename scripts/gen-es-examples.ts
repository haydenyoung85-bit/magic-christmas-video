import { composeGiftVideo } from "../lib/video/compose";
const items = [
  { n: 1, names: ["Abuela"], message: "¡Feliz Navidad! Te queremos" },
  { n: 2, names: ["Familia"], message: "¡Con cariño de todos! Hasta pronto" },
  { n: 3, names: ["Mateo"], message: "¡Te extrañamos! Feliz Navidad" },
];
(async () => { for (const i of items) {
  await composeGiftVideo({ inputPath: "/workspace/mcv-pixar-examples/raw" + i.n + ".mp4", outputPath: "/workspace/magic-christmas-video/public/examples/example-" + i.n + "-es.mp4", names: i.names, message: i.message, locale: "es" });
  console.log("ok", i.n);
} })();
