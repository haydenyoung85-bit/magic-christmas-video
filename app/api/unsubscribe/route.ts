import { unsubscribe } from "@/lib/abandon";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function page(ok: boolean) {
  const body = ok
    ? "<h1>You are unsubscribed.</h1><p>We will not email you again.</p><h1 lang='es'>Listo, cancelaste la suscripción.</h1><p lang='es'>No te enviaremos más correos.</p>"
    : "<h1>This link has expired.</h1><p lang='es'>Este enlace ya no es válido.</p>";
  return new Response(
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Magic Christmas Video</title><body style="font-family:Arial,sans-serif;font-size:20px;background:#FFF8EC;color:#2B1A14;padding:24px;max-width:520px;margin:auto">${body}<p><a href="/" style="color:#B3121F">Magic Christmas Video</a></p></body>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

async function handle(req: Request) {
  const u = new URL(req.url);
  const ok = await unsubscribe(u.searchParams.get("email") ?? "", u.searchParams.get("token") ?? "").catch(() => false);
  return page(ok);
}
export const GET = handle;
export const POST = handle; // List-Unsubscribe-Post one-click
