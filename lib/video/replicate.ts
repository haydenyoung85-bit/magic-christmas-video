import { requireEnv, siteUrl } from "../env";
import type { VideoProvider } from "./types";

const DEFAULT_MODEL = "bytedance/seedance-1-lite";

/**
 * Input field names differ per model. The defaults below fit bytedance/seedance-1-lite
 * (image, prompt, duration, aspect_ratio). If you change REPLICATE_MODEL, check that
 * model's "API" tab on replicate.com and adjust `buildInput` here.
 */
export function buildInput(imageUrl: string, prompt: string): Record<string, unknown> {
  return {
    image: imageUrl,
    prompt,
    duration: 5,
    resolution: "720p",
    camera_fixed: false,
    aspect_ratio: "9:16",
  };
}

function headers() {
  return {
    Authorization: `Bearer ${requireEnv("REPLICATE_API_TOKEN")}`,
    "Content-Type": "application/json",
  };
}

export const replicateProvider: VideoProvider = {
  async start({ imageUrl, prompt, orderId }) {
    const model = process.env.REPLICATE_MODEL || DEFAULT_MODEL;
    const body: Record<string, unknown> = { input: buildInput(imageUrl, prompt) };
    const base = siteUrl();
    if (base.startsWith("https://")) {
      body.webhook = `${base}/api/replicate/webhook?orderId=${encodeURIComponent(orderId)}`;
      body.webhook_events_filter = ["completed"];
    }
    const res = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Replicate start failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as { id: string };
    return { jobId: json.id };
  },

  async check(jobId) {
    const res = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(jobId)}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Replicate check failed (${res.status})`);
    const p = (await res.json()) as { status: string; output?: string | string[] | null; error?: string | null };
    if (p.status === "succeeded") {
      const url = Array.isArray(p.output) ? p.output[0] : p.output;
      if (!url) return { status: "failed", error: "No video returned" };
      return { status: "succeeded", videoUrl: url };
    }
    if (p.status === "failed" || p.status === "canceled") {
      return { status: "failed", error: p.error || p.status };
    }
    return { status: "processing" };
  },
};
