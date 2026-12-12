import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin";
import { logFunnelEvent } from "@/lib/funnel";
import { getLimiter, getStripe } from "@/lib/clients";
import { getPreview } from "@/lib/preview";
import { markPaidAndStart, saveOrder, type Order } from "@/lib/orders";
import { siteUrl } from "@/lib/env";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail, MAX_PHOTO_BYTES, MIME_FOR, sniffImage } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 60; // cartoonizing the photo (step 1) takes ~5-15 s before the video starts

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const limiter = getLimiter();
    if (limiter) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
      const { success } = await limiter.limit(ip);
      if (!success) return fail("You have tried a few times already. Please wait about 10 minutes and try again.", 429);
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return fail("We could not read your form. Please try again.");
    }

    // A free preview (if any) gives us the photo and the exact cartoon they saw, so the video matches it.
    const preview = await getPreview(String(form.get("previewId") ?? ""));
    const photo = form.get("photo");
    const hasPhoto = photo instanceof File && photo.size > 0;
    if (!hasPhoto && !preview) return fail("Please choose a photo first.");
    let bytes: Uint8Array | null = null;
    let kind: ReturnType<typeof sniffImage> = null;
    if (hasPhoto && !preview) {
      if (photo.size > MAX_PHOTO_BYTES) return fail("That photo is too big. Please choose one smaller than 10 MB.");
      bytes = new Uint8Array(await photo.arrayBuffer());
      kind = sniffImage(bytes);
      if (!kind) return fail("That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.");
    }

    const names = form
      .getAll("names")
      .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
      .filter(Boolean)
      .slice(0, MAX_NAMES);
    if (names.length === 0) return fail("Please type at least one name.");
    const message = cleanText(String(form.get("message") ?? ""));
    if (message.length > MAX_MESSAGE_LENGTH) return fail(`Please keep your message under ${MAX_MESSAGE_LENGTH} letters.`);
    const email = String(form.get("email") ?? "").trim();
    if (!isEmail(email)) return fail("Please check your email address. It should look like name@example.com.");
    const recipientEmail = String(form.get("recipientEmail") ?? "").trim();
    if (recipientEmail && !isEmail(recipientEmail)) return fail("Please check their email address. It should look like name@example.com.");

    const id = crypto.randomUUID();
    let photoUrl = preview?.photoUrl ?? "";
    if (!photoUrl && bytes && kind) {
      const blob = await put(`photos/${id}.${kind}`, new Blob([bytes as BlobPart], { type: MIME_FOR[kind] }), {
        access: "public",
        contentType: MIME_FOR[kind],
        addRandomSuffix: true,
      });
      photoUrl = blob.url;
    }

    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl,
      ...(preview ? { cartoonUrl: preview.cleanCartoonUrl, previewId: preview.previewId } : {}),
      names,
      message,
      email,
      ...(recipientEmail ? { recipientEmail } : {}),
      createdAt: Date.now(),
    };
    await saveOrder(order);

    if (isAdmin(form.get("admin"))) {
      // &sample=1 on the admin link uses a bundled clip instead of the AI model (free pipeline test).
      if (form.get("sample") === "1") await saveOrder({ ...order, sample: true });
      await markPaidAndStart(id);
      return NextResponse.json({ url: `/processing/${id}?paid=1` });
    }

    const base = siteUrl(req);
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      branding_settings: { display_name: "Magic Christmas Video" },
      customer_email: email,
      client_reference_id: id,
      metadata: { orderId: id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 949,
            product_data: { name: "Magic Christmas Video" },
          },
        },
      ],
      success_url: `${base}/processing/${id}?paid=1`,
      cancel_url: `${base}/cancel`,
    });
    if (!session.url) throw new Error("No checkout URL");
    await logFunnelEvent("checkout_started", { email, orderId: id });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
