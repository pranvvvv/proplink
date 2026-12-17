import { startCheckout } from "@/lib/billing";
import { json, fail, requireUser } from "@/lib/http";

export async function POST() {
  const r = await requireUser();
  if ("res" in r) return r.res;
  try {
    return json(await startCheckout(r.user));
  } catch (e) {
    console.error("checkout failed", e);
    return fail("Could not start the payment. Please try again in a minute.", 502);
  }
}
