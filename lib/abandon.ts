import { getRedis, getResend } from "./clients";
import { emailEnabled, scheduleAbandonedMail } from "./email";
import { siteUrl } from "./env";
import type { Locale } from "./locale";
import { lockOnce, unlock } from "./orders";
import { getSiteConfig } from "./site-config";

const PAID = "mcv:paid";
const UNSUB = "mcv:unsub";
const idKey = (e: string) => `mcv:abandon:id:${e}`;
const tokKey = (t: string) => `mcv:unsubtok:${t}`;
const norm = (e: string) => e.trim().toLowerCase();
const DELAY_MS = 60 * 60 * 1000;

/** Cancel a scheduled abandoned-preview email for this address, if any. Never throws. */
export async function cancelAbandoned(email: string): Promise<void> {
  try {
    const e = norm(email);
    const redis = getRedis();
    const id = await redis.get<string>(idKey(e));
    if (!id) return;
    if (emailEnabled()) {
      const { error } = await getResend().emails.cancel(id);
      if (error) console.error("[abandon] cancel failed", error.message);
    }
    await redis.del(idKey(e));
  } catch (err) {
    console.error("[abandon] cancel error", err);
  }
}

/** Any completed payment: never email this person a reminder, and cancel one already scheduled. */
export async function markEmailPaid(email: string): Promise<void> {
  try {
    await getRedis().sadd(PAID, norm(email));
  } catch (err) {
    console.error("[abandon] could not mark paid", err);
  }
  await cancelAbandoned(email);
}

export async function unsubscribe(email: string, token: string): Promise<boolean> {
  const e = norm(email);
  if (!e || !/^[0-9a-f-]{36}$/.test(token)) return false;
  const redis = getRedis();
  const owner = await redis.get<string>(tokKey(token));
  if (!owner || owner !== e) return false;
  await redis.sadd(UNSUB, e);
  await cancelAbandoned(e);
  return true;
}

/**
 * Schedule the one-and-only "your video is waiting" email for 1 hour after a free preview.
 * Rules: one per email address ever, never to buyers, never to people who unsubscribed.
 * Never throws (a preview must never fail because of this).
 */
export async function scheduleAbandoned(o: { email: string; previewId: string; locale: Locale }): Promise<void> {
  try {
    if (!emailEnabled()) return;
    const e = norm(o.email);
    const redis = getRedis();
    const [paid, unsub] = await Promise.all([redis.sismember(PAID, e), redis.sismember(UNSUB, e)]);
    if (paid || unsub) return;
    if (!(await lockOnce(`abandon:${e}`, 60 * 60 * 24 * 365))) return; // one email only, ever
    try {
      const token = crypto.randomUUID();
      await redis.set(tokKey(token), e, { ex: 60 * 60 * 24 * 90 });
      const base = siteUrl();
      const unsubscribeUrl = `${base}/api/unsubscribe?email=${encodeURIComponent(e)}&token=${token}`;
      const id = await scheduleAbandonedMail({
        to: o.email.trim(),
        locale: o.locale,
        imageUrl: `${base}/api/preview-image/${o.previewId}`,
        unsubscribeUrl,
        sendAt: new Date(Date.now() + ((await getSiteConfig()).settings.abandonedDelayMinutes * 60 * 1000 || DELAY_MS)),
      });
      if (id) {
        await redis.set(idKey(e), id, { ex: 60 * 60 * 24 * 3 });
        // They may have paid while we were scheduling.
        if (await redis.sismember(PAID, e)) await cancelAbandoned(e);
      }
    } catch (err) {
      await unlock(`abandon:${e}`).catch(() => {});
      throw err;
    }
  } catch (err) {
    console.error("[abandon] schedule failed", err);
  }
}

/** Creates a 90-day unsubscribe token for this address (used by the Pix recovery email). */
export async function unsubToken(email: string): Promise<string> {
  const token = crypto.randomUUID();
  await getRedis().set(tokKey(token), norm(email), { ex: 60 * 60 * 24 * 90 });
  return token;
}
