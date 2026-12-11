export type VideoStatus = "processing" | "succeeded" | "failed";

export interface VideoProvider {
  start(input: { imageUrl: string; prompt: string; orderId: string; cartoonUrl?: string }): Promise<{ jobId: string }>;
  check(jobId: string): Promise<{ status: VideoStatus; videoUrl?: string; error?: string }>;
}
