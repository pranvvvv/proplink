"use client";
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Download } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallButton() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", h);
    const done = () => setEvt(null);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", h); window.removeEventListener("appinstalled", done); };
  }, []);
  if (!evt) return null;
  return (
    <Button
      label="Install app"
      variant="secondary"
      size="sm"
      icon={<Download size={16} />}
      onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); }}
    />
  );
}
