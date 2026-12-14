# Magic Christmas Video

A mobile-first web shop. A customer uploads a photo, types 1–3 names and an optional message, pays $39.99 once through Stripe, and gets a short vertical Christmas video (made by an image-to-video AI model) by download link and email.

Stack: Next.js 14 (App Router, TypeScript, Tailwind), Stripe Checkout, Vercel Blob, Upstash Redis, Replicate, Resend.

## Environment variables

Copy `.env.example` to `.env.local`. `npm run build` works with none of them set.

| Variable | Where to get it |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe Dashboard → Developers → API keys → Publishable key (`pk_live_...`). Enables on-site Apple Pay / Google Pay / Link express buttons; without it only hosted checkout shows. Also enable Apple Pay + Google Pay + Link in Dashboard → Settings → Payments → Payment methods, and register `magicchristmasvideo.shop` under Settings → Payments → Apple Pay |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Developers → Webhooks → your endpoint → Signing secret (or printed by `stripe listen`) |
| `NEXT_PUBLIC_SITE_URL` | Your public URL, e.g. `https://yourdomain.com`. Optional on Vercel (falls back to Vercel's URL variables) |
| `BLOB_READ_WRITE_TOKEN` | Vercel project → Storage → Create Blob store (added automatically when linked) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Vercel Marketplace → Upstash Redis, or console.upstash.com (Vercel KV variable names `KV_REST_API_*` also work) |
| `VIDEO_PROVIDER` | `replicate` (default) or `higgsfield` (stub, not implemented) |
| `REPLICATE_API_TOKEN` | replicate.com → Account → API tokens |
| `REPLICATE_MODEL` | Model as `owner/name`. Default `bytedance/seedance-1-lite` |
| `HIGGSFIELD_API_KEY` | Only for the future Higgsfield adapter |
| `RESEND_API_KEY` | resend.com → API Keys |
| `EMAIL_FROM` | A sender on a domain verified in Resend, e.g. `Magic Christmas Video <hello@yourdomain.com>` |
| `SUPPORT_EMAIL` | Your support address (server-side) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Same address; shown on the "something went wrong" page |
| `ADMIN_TEST_SECRET` | Optional. 16+ random characters. Enables free test orders (see "Free admin test orders") |
| `FFMPEG_PATH` | Optional. Use this ffmpeg binary instead of the bundled `ffmpeg-static` (e.g. for the local CLI) |
| `MOVING_PREVIEW_ENABLED` | Watermarked moving preview kill switch. Default on; set `0` to stop new clip generation (poster preview remains). Paid orders bypass it |
| `MOVING_PREVIEW_DAILY_CAP` | Max moving-preview clips generated per day (default 50 ≈ $9/day at ~$0.18/clip). One clip per preview; the clean clip is reused on payment |

Rate limiting (5 requests per 10 minutes per IP on `/api/checkout`) uses Upstash and is skipped in local dev if Redis is not configured. In production, missing Redis makes the checkout route return an error.

## Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Add a Blob store and an Upstash Redis integration to the project (Storage / Marketplace).
3. Add the remaining environment variables above, then deploy.
4. Create the Stripe webhook (below) using your deployed domain and add its signing secret as `STRIPE_WEBHOOK_SECRET`. Redeploy.
5. Verify your sending domain in Resend.

## Stripe webhook

- Test mode and live mode each need their own endpoint and secret.
- Dashboard → Developers → Webhooks → Add endpoint.
- URL: `https://YOUR_DOMAIN/api/stripe/webhook`
- Event: `checkout.session.completed`
- Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

Local development:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Use the `whsec_...` it prints as `STRIPE_WEBHOOK_SECRET`. Replicate cannot reach `localhost`, but that is fine: the processing page polls and drives completion itself.

The webhook is idempotent: each Stripe event id and each order's "started" step are guarded by Redis `SET NX` locks, so retries never start two jobs.

## End-to-end test

1. Use test keys and `npm run dev` (with `stripe listen` running).
2. Open http://localhost:3000, tap **Create My Video**, choose a photo, type a name and your email, tap **Continue**.
3. Pay with card `4242 4242 4242 4242`, any future expiry, any CVC, any ZIP.
4. You land on `/processing/<orderId>?paid=1`. It shows "Confirming your payment", then "Making your video" (about 2–5 minutes), then a **Download My Video** button, and the email arrives once.
5. Check `/cancel` by pressing back on the Stripe page.

## How completion works

`GET /api/orders/[orderId]` (polled every 5 seconds) checks Replicate whenever the order is `processing`. Replicate also calls `POST /api/replicate/webhook?orderId=...` when your site URL is `https`; the payload is ignored and only triggers the same check. When the clip is ready, `advanceOrder()` (`lib/orders.ts`), under a Redis lock (300 s TTL):

1. downloads the AI clip to `/tmp`,
2. runs `composeGiftVideo()` (`lib/video/compose.ts`) to make the finished gift video,
3. uploads the result to Vercel Blob (so the URL never expires), marks the order `ready`, and sends the email once.

If composing fails, the error is logged (`[compose] FAILED ...`) and the raw clip is uploaded instead, so the customer still gets a video. Temp files are always removed. The public order endpoint returns only `status` and a download path, never email, names or photo. Downloads go through `/api/orders/[orderId]/download` (`Content-Disposition: attachment`). Orders expire from Redis after 30 days.

**Function time limit.** Both routes that can run `advanceOrder` (`/api/orders/[orderId]` and `/api/replicate/webhook`) export `maxDuration = 60`, the Vercel Hobby maximum. Composing a 5 s 720p clip takes a few seconds; the download and upload add some more. If you add another route that calls `advanceOrder`, give it `maxDuration = 60` and add it to `experimental.outputFileTracingIncludes` in `next.config.mjs`.

### The gift video (compose step)

`composeGiftVideo({ inputPath, outputPath, names, message })` runs ffmpeg (the `ffmpeg-static` npm package; set `FFMPEG_PATH` to use another binary) and produces a 720x1280, 30 fps H.264 + AAC mp4:

- the AI clip is fitted inside 9:16 over a blurred, darkened copy of itself (no cropping of faces);
- the last frame is held for 3.5 s;
- a greeting ("Merry Christmas, Grandma & Grandpa!") fades in at 0.4 s with a small upward slide and fades out at 3.6 s; the customer's message (default "Merry Christmas! We love you") fades in just before the clip ends and stays to the end. Text is cream with a gold glow and soft shadow; long text wraps and shrinks, and characters the font cannot draw (emoji, hearts) are removed. It is drawn from a generated ASS subtitle file (libass) rather than ffmpeg's `drawtext`, because the `ffmpeg-static` binary is built without `drawtext`; any `FFMPEG_PATH` binary therefore needs libass;
- `assets/music/jingle-bells.m4a` plays under it (volume 0.8, 2.5 s fade-out). Any audio in the AI clip is ignored.

The ffmpeg binary, `assets/fonts/**` and `assets/music/**` are bundled into the two routes through `experimental.outputFileTracingIncludes` in `next.config.mjs`, and `ffmpeg-static` is listed in `serverComponentsExternalPackages`.

**Try it locally** (no API calls):

```
FFMPEG_PATH=$(which ffmpeg) npx tsx scripts/compose-local.ts public/examples/example-1.mp4 /tmp/out.mp4 --names "Grandma, Grandpa" --message "We love you!"
```

### Licenses

- **Music.** The tune "Jingle Bells" (James Lord Pierpont, 1857) is in the public domain. `assets/music/jingle-bells.m4a` is our own synthesized rendition (music-box bells, chords, sleigh bells), generated by `scripts/make-music.py` (`python3 scripts/make-music.py`, needs numpy and ffmpeg). No license is needed.
- **Font.** "Mountains of Christmas" Bold (Tart Workshop) in `assets/fonts/`. In the google/fonts repository it is under the Apache License 2.0, which allows commercial use and redistribution; the license text is `assets/fonts/LICENSE.txt`.

### Free admin test orders

Set `ADMIN_TEST_SECRET` (16+ random characters, in Vercel env vars or `.env.local`), then open:

```
https://YOURDOMAIN/create?admin=<ADMIN_TEST_SECRET>
```

Fill in the form as usual. The order skips Stripe and starts the video right away (you land on `/processing/<id>?paid=1`). A wrong or missing secret silently falls back to the normal Stripe flow; the rate limit and validation still apply. This does call Replicate and Resend, so it costs real (small) money. Remove the variable to disable the feature.

Add `&sample=1` to the admin link (`/create?admin=<secret>&sample=1`) to skip the AI model and use the bundled clip `public/examples/source-1.mp4`. Everything after that is the real pipeline (compose with text and music, Blob upload, emails), so it is a free end-to-end check.

## The video prompt (2-step storybook cartoon)

Defined in `lib/prompt.ts`. The AI models are **not** asked to render any text (models misspell it); names and message are added by the compose step.

1. **Cartoonize** (`CARTOON_PROMPT`, `black-forest-labs/flux-kontext-pro`, 9:16 jpg, about 5-10 s and about $0.04): the customer's photo becomes a warm painterly storybook cartoon illustration in a cozy Christmas scene. Runs synchronously in `replicateProvider.start` (`Prefer: wait=60`); if it fails, the original photo is used so a paid order still gets a video.
2. **Animate** (`BASE_PROMPT`, seedance-1-lite, async with the webhook as before): the cartoon characters smile, wave and blow a kiss.

## The Replicate API call

`lib/video/replicate.ts`:

```
POST https://api.replicate.com/v1/models/bytedance/seedance-1-lite/predictions
Authorization: Bearer $REPLICATE_API_TOKEN
Content-Type: application/json
```

```json
{
  "input": {
    "image": "https://<blob-url>/photos/<orderId>-xxxx.jpg",
    "prompt": "A warm, joyful Christmas moment. ...",
    "duration": 5,
    "resolution": "720p",
    "camera_fixed": false,
    "aspect_ratio": "9:16"
  },
  "webhook": "https://YOUR_DOMAIN/api/replicate/webhook?orderId=<orderId>",
  "webhook_events_filter": ["completed"]
}
```

`webhook` fields are only sent when the site URL is https. Status is read with `GET https://api.replicate.com/v1/predictions/{id}`; `output` is the video URL.

**Input field names differ per model.** If you change `REPLICATE_MODEL`, open that model's API tab on replicate.com and edit `buildInput()` in `lib/video/replicate.ts`.

To add another provider, implement `VideoProvider` (`lib/video/types.ts`) and register it in `lib/video/index.ts`. `higgsfield.ts` is a stub that throws "not implemented".

## Swapping the demo examples

The home page reads `lib/examples.ts` (`{ title, photo, video, poster? }`). Files live in `public/examples/`.

- Photos: `example-N-photo.jpg` (the customer's original photo).
- Videos: vertical `example-1.mp4`, `example-2.mp4`, `example-3.mp4` (H.264, 540x960 or 720x1280). Each card has a "Sound" button, so keep the audio track if you want visitors to hear the music.
- Posters: `example-N-poster.jpg`, a frame from the matching video.

## Known limits

- HEIC is accepted and stored, but some video models only take JPG/PNG/WebP; if your model rejects HEIC, convert on upload (e.g. with `sharp`).
- If the ready email fails to send, it is not retried automatically once the order is `ready`; the on-screen download still works.
- If the Stripe webhook is misconfigured the order stays on "Confirming your payment".
