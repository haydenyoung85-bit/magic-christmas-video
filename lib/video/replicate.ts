import { requireEnv, siteUrl } from "../env";
import type { VideoProvider } from "./types";
import { CARTOON_PROMPT } from "../prompt";

const DEFAULT_MODEL = "bytedance/seedance-1-lite";
// google/nano-banana: ~$0.039/image, ~8s, clean Pixar 3D Christmas look. Set CARTOON_MODEL to override.
const CARTOON_MODEL = process.env.CARTOON_MODEL || "google/nano-banana";
const CARTOON_DEADLINE_MS = 45_000;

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
    "User-Agent": "magic-christmas-video/1.0",
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Prediction = {
  id: string;
  status: string;
  output?: string | string[] | null;
  error?: string | null;
};

/** POST a prediction, retrying briefly on 429 (Replicate throttles low-credit accounts). */
async function createPrediction(model: string, body: Record<string, unknown>, extra?: Record<string, string>): Promise<Prediction> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: "POST",
      headers: { ...headers(), ...extra },
      body: JSON.stringify(body),
    });
    if (res.status === 429 && attempt < 3) {
      const j = (await res.json().catch(() => ({}))) as { retry_after?: number };
      await sleep(Math.min(10, Math.max(1, j.retry_after ?? 3)) * 1000 + 250);
      continue;
    }
    if (!res.ok) throw new Error(`Replicate ${model} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    return (await res.json()) as Prediction;
  }
}

/**
 * Step 1: turn the customer's photo into a warm storybook cartoon still with flux-kontext-dev
 * (about 5-10 s, about $0.025). Uses Prefer: wait, then polls briefly. Returns the image URL.
 */
export async function cartoonize(imageUrl: string): Promise<string> {
  const t0 = Date.now();
  let p = await createPrediction(
    CARTOON_MODEL,
    {
      input: CARTOON_MODEL.includes("nano-banana")
        ? {
            image_input: [imageUrl],
            prompt: CARTOON_PROMPT,
            aspect_ratio: "9:16",
            output_format: "jpg",
          }
        : {
            input_image: imageUrl,
            prompt: CARTOON_PROMPT,
            aspect_ratio: "9:16",
            output_format: "jpg",
            // safety_tolerance exists on the pro model only.
            ...(CARTOON_MODEL.endsWith("-pro") ? { safety_tolerance: 2 } : {}),
          },
    },
    { Prefer: "wait=60" },
  );
  while ((p.status === "starting" || p.status === "processing") && Date.now() - t0 < CARTOON_DEADLINE_MS) {
    await sleep(1500);
    const res = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(p.id)}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (res.ok) p = (await res.json()) as Prediction;
  }
  const url = Array.isArray(p.output) ? p.output[0] : p.output;
  if (p.status !== "succeeded" || !url) throw new Error(`Cartoonize ${p.status}: ${p.error ?? "no output"}`);
  return url;
}

/** Start the exact 5s Seedance clip used for the paid video (also used for the watermarked moving preview). */
export async function startSeedanceClip(imageUrl: string, prompt: string): Promise<string> {
  const model = process.env.REPLICATE_MODEL || DEFAULT_MODEL;
  const json = await createPrediction(model, { input: buildInput(imageUrl, prompt) });
  return json.id;
}

export async function checkSeedanceClip(jobId: string): Promise<{ status: "processing" | "succeeded" | "failed"; videoUrl?: string; error?: string }> {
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
  if (p.status === "failed" || p.status === "canceled") return { status: "failed", error: p.error || p.status };
  return { status: "processing" };
}

export const replicateProvider: VideoProvider = {
  async start({ imageUrl, prompt, orderId, cartoonUrl }) {
    const model = process.env.REPLICATE_MODEL || DEFAULT_MODEL;
    // Step 1: cartoonize. If it fails (e.g. a safety filter), fall back to the original photo
    // so a paid customer still gets a video.
    // If the customer saw a free preview, reuse that exact cartoon (cheaper, and the video matches it).
    let startImage = cartoonUrl || imageUrl;
    if (!cartoonUrl) {
      try {
        startImage = await cartoonize(imageUrl);
      } catch (e) {
        console.error(`[cartoonize] FAILED for ${orderId}, using original photo:`, e);
      }
    }
    // Step 2: animate asynchronously; the Replicate webhook / polling picks up the result.
    const body: Record<string, unknown> = { input: buildInput(startImage, prompt) };
    const base = siteUrl();
    if (base.startsWith("https://")) {
      body.webhook = `${base}/api/replicate/webhook?orderId=${encodeURIComponent(orderId)}`;
      body.webhook_events_filter = ["completed"];
    }
    const json = await createPrediction(model, body);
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
