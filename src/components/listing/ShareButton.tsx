"use client";

import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { Share2 } from "lucide-react";

export function ShareButton({ title }: { title: string }) {
  const toast = useToast();
  return (
    <Button label="Share" size="sm" icon={<Share2 size={16} />} onClick={async () => {
      const url = window.location.href;
      if (navigator.share) { try { await navigator.share({ title, url }); return; } catch { return; } }
      await navigator.clipboard.writeText(url);
      toast({ body: "Link copied to clipboard" });
    }} />
  );
}
