import { NextResponse } from "next/server";
import { PREVIEW_LIMIT, getPreviewLimiter } from "@/lib/clients";
import { isAdmin } from "@/lib/admin";
import { parseIntake, uploadPhoto } from "@/lib/intake";
import { saveOrder, type Order } from "@/lib/orders";
import { getVideoProvider } from "@/lib/video";
import { buildPrompt } from "@/lib/prompt";

export const runtime = "nodejs";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Free watermarked preview: generates the video once, then waits for payment to unlock the clean copy. */
export async function POST(req: Request) {
  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return fail("We could not read your form. Please try again.");
    }
    const parsed = await parseIntake(form);
    if ("error" in parsed) return fail(parsed.error);
    const { intake } = parsed;

    // Admin test link skips the limit and may use the free sample clip.
    const admin = isAdmin(form.get("admin"));
    const sample = admin && form.get("sample") === "1";
    if (!admin) {
      const limiter = getPreviewLimiter();
      if (limiter) {
        const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
        const { success } = await limiter.limit(ip);
        if (!success) {
          return fail(
            `You have used your ${PREVIEW_LIMIT} free previews for today. Please come back tomorrow, or make a video from one of the previews you already have.`,
            429,
          );
        }
      }
    }

    const id = crypto.randomUUID();
    const photoUrl = await uploadPhoto(id, intake);
    const order: Order = {
      id,
      status: "processing",
      preview: true,
      photoUrl,
      names: intake.names,
      message: intake.message,
      email: intake.email,
      sample: sample || undefined,
      createdAt: Date.now(),
    };
    await saveOrder(order);
    try {
      const { jobId } = await getVideoProvider({ sample }).start({
        imageUrl: photoUrl,
        prompt: buildPrompt({ names: order.names, message: order.message }),
        orderId: id,
      });
      await saveOrder({ ...order, jobId, startedAt: Date.now() });
    } catch (e) {
      console.error("preview start failed", e);
      await saveOrder({ ...order, status: "failed", error: "Could not start" });
      return fail("Something went wrong on our side. Please try again in a moment.", 500);
    }
    return NextResponse.json({ url: `/processing/${id}` });
  } catch (e) {
    console.error("preview error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
