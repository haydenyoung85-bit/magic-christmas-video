# Magic Christmas Video — handoff (keep updated every commit)

Repo: haydenyoung85-bit/magic-christmas-video, branch main. Live: https://magicchristmasvideo.shop (Vercel, git deploy; source lives only in GitHub).
Stack: Next.js 14 App Router, Tailwind, TypeScript; Stripe Checkout; Upstash Redis (`mcv:config` + funnel analytics); Replicate google/nano-banana previews (~$0.039/img); Vercel Blob; Resend; ffmpeg for sample/preview rendering.
Never put secrets in this file.

## Hard rules
1. No testimonials anywhere. 2. No "Oklahoma" text anywhere. 3. Keep the 4.98★ · 868 of 874 proof visible.
4. Mobile-first light mode, hand-made look (verify 390x844 + 412x915). 5. No long quiz; keep 20→55→85→100% bar.
6. Preview cap 3/IP/day (`/admin` previewLimitPer24h) unless approved with cost math.
7. Never spend money / create real Pix PaymentIntents / run paid previews in tests; use `?admin=0`.

## Last change: story film + recipient lock-in
- Paid video is a 35–45s 720×1280 story film (ffmpeg, existing music) around the one AI clip: title, photo zoom, cartoon pan, clip, dedication, greeting, poster. No second generation.
- Free preview is the first ~11s only (watermarked), ending as the cartoon pan starts. Dedication and ending are not in it. Failed previews do not spend the daily cap.
- /create (all 4 languages): who + required name + dedication before the photo. Buy button and sticky bar: “Send to [Name] — {price}”.
- Express checkout rejects a blank name and scrolls the error into view. Funnel events carry a session id, plus buy_tap, preview_failed (with duration), clip_ready / clip_failed, and express checkout events.

## Previous: /de/start (German funnel, EUR) — base ea574b3
- Locale `de` added (lib/locale.ts: Locale, tr() 5th arg, EUR money "34,90 €", PRICE_EUR video 3490 / photo 1790, ANCHOR_EUR 6990 display-only).
- `/de/start` + `/de/create` (same page; `?bonus=` keeps classic form) + `/de` redirects to `/de/start`. Built on CreateForm variant "start" with `isDeStart`: auto-preview after upload, single card button (no Pix, no WhatsApp, no bump sheet), anchor price, guarantee, proof line.
- Stripe: de uses `allowed_payment_method_types:["card"]` (Apple/Google Pay ride on card), EUR. Webhook stores currency "eur".
- Admin: EUR revenue card, DE language column, DE tab + EUR/anchor inputs in config editor.
- Sample preview: public/samples/sample-preview-de.jpg (free, rendered by scripts/render-sample-previews.ts <img> de).
- Not done: admin copyable summary lines don't include EUR/DE yet; EN/ES /start, Meta CAPI, Express Checkout Element.

## Open compliance items (not legal advice)
Impressum + Datenschutz pages, Widerrufsrecht handling for digital goods, and German price-anchor (Preisangabe) rules need review before running German ads. Confirm EUR cards/Apple/Google Pay enabled in Stripe.
