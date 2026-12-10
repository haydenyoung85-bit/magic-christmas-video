# Magic Christmas Video

A mobile-first web shop. A customer uploads a photo, types 1–3 names and an optional message, pays $14.99 once on Gumroad, and gets a short vertical Christmas video (made by an image-to-video AI model) by download link and email.

Stack: Next.js 14 (App Router, TypeScript, Tailwind), Gumroad, Vercel Blob, Upstash Redis, Replicate, Resend.

## Environment variables

Copy `.env.example` to `.env.local`. `npm run build` works with none of them set.

| Variable | Where to get it |
|---|---|
| `GUMROAD_ACCESS_TOKEN` | Gumroad → Settings → Advanced → Applications → create an application → Generate access token |
| `GUMROAD_PRODUCT_URL` | The product's public link, e.g. `https://you.gumroad.com/l/magicvideo` |
| `GUMROAD_PRODUCT_ID` | The `id` from `GET https://api.gumroad.com/v2/products?access_token=...` |
| `GUMROAD_PING_SECRET` | A long random string you make up; it goes in the ping URL as `?key=...` |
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

Rate limiting (5 requests per 10 minutes per IP on `/api/checkout`) uses Upstash and is skipped in local dev if Redis is not configured. In production, missing Redis makes the checkout route return an error.

## Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Add a Blob store and an Upstash Redis integration to the project (Storage / Marketplace).
3. Add the remaining environment variables above, then deploy.
4. Register the Gumroad ping (below) using your deployed domain. Redeploy.
5. Verify your sending domain in Resend.

## How payment works

1. `/api/checkout` stores the photo and the order (status `awaiting_payment`), then the buyer is sent to `GUMROAD_PRODUCT_URL?wanted=true&order_id=<orderId>&email=<email>`. Gumroad keeps unknown query params as `url_params` on the sale.
2. After payment Gumroad calls `POST /api/gumroad/ping?key=GUMROAD_PING_SECRET` (form-encoded, resource `sale`).
3. The ping body is **not trusted**. We take only `sale_id`, fetch `GET https://api.gumroad.com/v2/sales/{sale_id}` with the access token, and require: the right product (id or permalink), not refunded/disputed, price ≥ 1499 cents. The order id comes from `url_params.order_id` (fallbacks: custom fields, then the newest unpaid order from the same email).
4. The order is marked paid and the video job starts, guarded by a Redis lock so repeated pings never start two jobs. The buyer gets a "we got your order" email with a link to `/processing/<orderId>`, then the "video is ready" email.

Gumroad's receipt page cannot be pointed at our processing page from the API, so email is the main delivery. You can set the product's redirect/"Content" page in the Gumroad dashboard to `https://YOUR_DOMAIN/create` if you like.

## Gumroad ping

Register it once (replace the placeholders):

```bash
curl -X PUT https://api.gumroad.com/v2/resource_subscriptions \
  -d access_token=$GUMROAD_ACCESS_TOKEN \
  -d resource_name=sale \
  -d post_url="https://YOUR_DOMAIN/api/gumroad/ping?key=$GUMROAD_PING_SECRET"
```

Or paste the same URL into Gumroad → Settings → Advanced → Ping.

## End-to-end test

1. Run `npm run dev` with the Gumroad variables set. Gumroad cannot reach localhost, so for the ping use a tunnel, or POST a real `sale_id` to ‵/api/gumroad/ping?key=...‵ yourself.
2. Open http://localhost:3000, tap **Create My Video**, choose a photo, type a name and your email, tap **Continue**.
3. Buy the Gumroad product (use a 100%-off test code only if the price check is relaxed; otherwise pay the real $14.99 and refund it).
4. Open `/processing/<orderId>`. It shows "Confirming your payment", then "Making your video" (about 2–5 minutes), then a **Download My Video** button, and the email arrives once.
5. Check `/cancel` by pressing back on the Gumroad page.

## How completion works

`GET /api/orders/[orderId]` (polled every 5 seconds) checks Replicate whenever the order is `processing`. On success it copies the video into Vercel Blob (so the URL never expires), marks the order `ready`, and sends the email once (Redis lock). Replicate also calls `POST /api/replicate/webhook?orderId=...` when your site URL is `https`; the payload is ignored and only triggers the same check. The public order endpoint returns only `status` and a download path, never email, names or photo. Downloads go through `/api/orders/[orderId]/download`, which sends `Content-Disposition: attachment`. Orders expire from Redis after 30 days.

## The video prompt

Defined in `lib/prompt.ts` (`BASE_PROMPT`, `buildPrompt`):

```
Gentle festive Christmas scene, the person in the photo waves and smiles, soft snow falling, warm Christmas lights, cozy atmosphere, 5-8 seconds, vertical 9:16.
```

With names and a message, this is appended:

```
 A greeting card style message appears for NAME1, NAME2: "MESSAGE".
```

(Names only → message text defaults to "Merry Christmas!". Quotes and control characters are stripped from user text.)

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
    "prompt": "Gentle festive Christmas scene, ... vertical 9:16. A greeting card style message appears for Anna: \"Merry Christmas!\".",
    "duration": 5,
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

- Photos: replace `example-N-photo.svg` (or point `photo` at a `.jpg`).
- Videos: drop real vertical `example-1.mp4`, `example-2.mp4`, `example-3.mp4` into `public/examples/` (small H.264 files, under ~3 MB each, play best on phones). Until an mp4 exists, the labeled `example-N-video.svg` placeholder is shown instead.
- Optionally replace the `*-video.svg` posters with a `.jpg` frame and update `poster`.

## Known limits

- HEIC is accepted and stored, but some video models only take JPG/PNG/WebP; if your model rejects HEIC, convert on upload (e.g. with `sharp`).
- If the ready email fails to send, it is not retried automatically once the order is `ready`; the on-screen download still works.
- If the Gumroad ping is misconfigured the order stays on "Waiting for your payment".
