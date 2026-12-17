"use client";

import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Badge } from "@astryxdesign/core/Badge";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";

export type AdminPayment = { id: string; order_id: string; utr: string | null; status: string; amount_paise: number; updated_at: number; user_name: string; user_email: string; user_phone: string | null };

export function AdminPayments({ rows }: { rows: AdminPayment[] }) {
  const router = useRouter();
  async function act(id: string, action: "approve" | "reject") {
    await fetch(`/api/admin/payments/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    router.refresh();
  }
  if (!rows.length) return <EmptyState title="No payments yet" isCompact />;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {rows.map((p) => (
        <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex flex-col gap-0.5">
            <Text weight="semibold">{p.user_name} · ₹{p.amount_paise / 100}</Text>
            <Text size="sm" color="secondary">{p.user_email}{p.user_phone ? ` · ${p.user_phone}` : ""}</Text>
            <Text type="supporting" color="secondary">Order {p.order_id} · UTR <b>{p.utr || "—"}</b> · {new Date(p.updated_at).toLocaleString("en-IN")}</Text>
          </span>
          {p.status === "pending_review" ? (
            <span className="flex gap-2">
              <Button label="Approve" variant="primary" size="sm" clickAction={() => act(p.id, "approve")} />
              <Button label="Reject" variant="destructive" size="sm" clickAction={() => act(p.id, "reject")} />
            </span>
          ) : <Badge variant={p.status === "success" ? "success" : "error"} label={p.status === "success" ? "Approved" : "Rejected"} />}
        </li>
      ))}
    </ul>
  );
}
