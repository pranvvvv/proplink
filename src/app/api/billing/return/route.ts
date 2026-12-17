import { confirmWithProvider, appUrl } from "@/lib/billing";

export async function GET(req: Request) {
  const order = new URL(req.url).searchParams.get("order") || "";
  const status = order ? await confirmWithProvider(order).catch(() => "PENDING") : "FAILED";
  return Response.redirect(`${appUrl()}/billing?status=${String(status).toLowerCase()}`, 303);
}
export const POST = GET;
