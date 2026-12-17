import { orderStatus } from "@/lib/billing";
import { json, requireUser } from "@/lib/http";

export async function GET(req: Request) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const status = await orderStatus(new URL(req.url).searchParams.get("order") || "");
  return json({ status });
}
