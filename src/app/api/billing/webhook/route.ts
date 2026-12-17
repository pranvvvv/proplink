import { handleWebhook, confirmWithProvider, appUrl } from "@/lib/billing";

export const runtime = "nodejs";

// PhonePe posts a signed server-to-server webhook; Paytm posts the customer's browser here.
export async function POST(req: Request) {
  const raw = await req.text();
  const ctype = req.headers.get("content-type") || "";
  if (ctype.includes("application/x-www-form-urlencoded")) {
    const form = new URLSearchParams(raw);
    const order = form.get("ORDERID") || "";
    // Never trust the browser post: confirm with the provider's status API.
    const status = order ? await confirmWithProvider(order).catch(() => "PENDING") : "FAILED";
    return Response.redirect(`${appUrl()}/billing?status=${status.toLowerCase()}`, 303);
  }
  try {
    const res = await handleWebhook(raw, req.headers.get("x-verify") || "");
    return new Response(res.ok ? "OK" : "Unauthorized", { status: res.ok ? 200 : 401 });
  } catch {
    return new Response("Bad request", { status: 400 });
  }
}
