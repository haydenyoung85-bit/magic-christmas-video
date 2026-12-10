import { replicateProvider } from "./replicate";
import { higgsfieldProvider } from "./higgsfield";
import type { VideoProvider } from "./types";

export function getVideoProvider(): VideoProvider {
  return (process.env.VIDEO_PROVIDER || "replicate") === "higgsfield" ? higgsfieldProvider : replicateProvider;
}
export type { VideoProvider } from "./types";
