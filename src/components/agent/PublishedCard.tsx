"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { useToast } from "@astryxdesign/core/Toast";
import { Copy, ExternalLink, MessageCircle, Pencil } from "lucide-react";

export function shareText(title: string, url: string) {
  return `🏠 *${title}*\nAll photos, videos, documents & details here 👇\n${url}`;
}

export function PublishedCard({ slug, title, id, compact }: { slug: string; title: string; id: string; compact?: boolean }) {
  const [url, setUrl] = useState(`/p/${slug}`);
  const [qr, setQr] = useState<string | null>(null);
  const toast = useToast();
  useEffect(() => {
    const u = `${window.location.origin}/p/${slug}`;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- origin is only known in the browser
    setUrl(u);
    QRCode.toDataURL(u, { margin: 1, width: 240 }).then(setQr).catch(() => {});
  }, [slug]);
  return (
    <article className={`flex flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-sm ${compact ? "" : "sm:flex-row sm:items-center"}`}>
      {qr && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt="QR code for the listing link" className="h-32 w-32 self-center rounded-md border border-border" />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-3">
        <Heading level={3}>{compact ? "Share this listing" : "Your listing is live 🎉"}</Heading>
        <Text size="sm" color="secondary" maxLines={1}>{title}</Text>
        <code className="block truncate rounded-md bg-surface px-3 py-2 text-sm">{url}</code>
        <span className="flex flex-wrap gap-2">
          <Button label="Share on WhatsApp" variant="primary" icon={<MessageCircle size={16} />}
            href={`https://wa.me/?text=${encodeURIComponent(shareText(title, url))}`} target="_blank" rel="noopener noreferrer" />
          <Button label="Copy link" icon={<Copy size={16} />} onClick={async () => { await navigator.clipboard.writeText(url); toast({ body: "Link copied" }); }} />
          <Button label="Open page" variant="ghost" icon={<ExternalLink size={16} />} href={`/p/${slug}`} target="_blank" />
          {!compact && <Button label="Edit" variant="ghost" icon={<Pencil size={16} />} href={`/dashboard/listings/${id}`} />}
        </span>
      </span>
    </article>
  );
}
