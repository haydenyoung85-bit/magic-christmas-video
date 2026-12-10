import { replicateProvider } from "./replicate";
import { higgsfieldProvider } from "./higgsfield";
import type { VideoProvider } from "./types";
import { siteUrl } from "../env";

export function getVideoProvider(opts?: { sample?: boolean }): VideoProvider {
  if (opts?.sample) return sampleProvider;
  return (process.env.VIDEO_PROVIDER || "replicate") === "higgsfield" ? higgsfieldProvider : replicateProvider;
}

/**
 * Admin-only: skips the AI model and returns a bundled sample clip, so the rest of the real pipeline
 * (compose with text + music, Blob upload, email) can be tested for free. Only reachable via the
 * admin test link with &sample=1.
 */
export const sampleProvider: VideoProvider = {
  async start() {
    return { jobId: "sample" };
  },
  async check() {
    return { status: "succeeded", videoUrl: `${siteUrl()}/examples/source-1.mp4` };
  },
};
export type { VideoProvider } from "./types";
