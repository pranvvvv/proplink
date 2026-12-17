"use client";

import { useState } from "react";
import { Lightbox, type LightboxMedia } from "@astryxdesign/core/Lightbox";
import { Button } from "@astryxdesign/core/Button";
import { Images } from "lucide-react";
import type { MediaRef } from "@/lib/listing/schema";

export function Gallery({ photos, title }: { photos: MediaRef[]; title: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const media: LightboxMedia[] = photos.map((p) => ({ src: p.url, alt: p.label || title, caption: p.label }));
  const show = (i: number) => { setIndex(i); setOpen(true); };
  if (!photos.length) return null;
  const rest = photos.slice(1, 5);
  return (
    <>
      {/* Mobile: swipeable strip */}
      <span className="pl-scroll-x relative -mx-4 flex snap-x snap-mandatory overflow-x-auto md:hidden">
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => show(i)} className="relative w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.label || title} className="aspect-[4/3] w-full object-cover" loading={i === 0 ? "eager" : "lazy"} />
            <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">{i + 1} / {photos.length}</span>
            {p.label && <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">{p.label}</span>}
          </button>
        ))}
      </span>
      {/* Desktop: mosaic */}
      <span className={`relative hidden gap-2 overflow-hidden rounded-xl md:grid ${rest.length ? "md:grid-cols-4 md:grid-rows-2" : ""} h-[460px]`}>
        <button type="button" onClick={() => show(0)} className={`group relative overflow-hidden ${rest.length ? "col-span-2 row-span-2" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[0].url} alt={photos[0].label || title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        </button>
        {rest.map((p, i) => (
          <button key={p.id} type="button" onClick={() => show(i + 1)} className={`group relative overflow-hidden ${rest.length < 4 && i === rest.length - 1 ? "col-span-2" : ""} ${rest.length === 1 ? "row-span-2" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.label || title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" />
            {p.label && <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white">{p.label}</span>}
          </button>
        ))}
        <span className="absolute bottom-4 right-4">
          <Button label={`View all ${photos.length} photos`} icon={<Images size={16} />} elevation="med" onClick={() => show(0)} />
        </span>
      </span>
      <Lightbox isOpen={open} onOpenChange={setOpen} media={media} index={index} onIndexChange={setIndex} hasZoom />
    </>
  );
}

export function PlanGallery({ plans, title }: { plans: MediaRef[]; title: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {plans.map((p, i) => (
          <li key={p.id}>
            <button type="button" onClick={() => { setIndex(i); setOpen(true); }} className="block w-full overflow-hidden rounded-lg border border-border bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.label || "Floor plan"} className="aspect-square w-full object-contain p-2" loading="lazy" />
              <span className="block border-t border-border px-3 py-2 text-left text-sm text-secondary">{p.label || `Plan ${i + 1}`}</span>
            </button>
          </li>
        ))}
      </ul>
      <Lightbox isOpen={open} onOpenChange={setOpen} media={plans.map((p) => ({ src: p.url, alt: p.label || title, caption: p.label }))} index={index} onIndexChange={setIndex} hasZoom />
    </>
  );
}
