// Usage: npx tsx scripts/compose-local.ts <in.mp4> <out.mp4> --names "Grandma" --names "Grandpa" --message "..."
// Uses system ffmpeg when FFMPEG_PATH is set, otherwise ffmpeg-static.
import { composeGiftVideo } from "../lib/video/compose";

const argv = process.argv.slice(2);
const positional: string[] = [];
const names: string[] = [];
let message = "";
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--names") names.push(...argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
  else if (argv[i] === "--message") message = argv[++i] ?? "";
  else positional.push(argv[i]);
}
const [inputPath, outputPath] = positional;
if (!inputPath || !outputPath) {
  console.error('Usage: npx tsx scripts/compose-local.ts <in.mp4> <out.mp4> --names "Grandma, Grandpa" --message "..."');
  process.exit(1);
}
const t0 = Date.now();
composeGiftVideo({ inputPath, outputPath, names, message })
  .then(() => console.log(`wrote ${outputPath} in ${((Date.now() - t0) / 1000).toFixed(1)}s`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
