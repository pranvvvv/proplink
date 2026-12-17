"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Badge } from "@astryxdesign/core/Badge";
import { FileText, Film, ImagePlus, Star, Trash2, UploadCloud } from "lucide-react";
import type { MediaKind, MediaRef } from "@/lib/listing/schema";

const ACCEPT: Record<MediaKind, string> = {
  photo: "image/*",
  floorplan: "image/*",
  video: "video/*",
  doc: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*",
};
const NOUN: Record<MediaKind, string> = { photo: "photos", floorplan: "floor plans", video: "videos", doc: "documents" };
const PHOTO_LABELS = ["Living room", "Bedroom", "Kitchen", "Bathroom", "Balcony", "View", "Exterior", "Lobby", "Amenities"];
const DOC_LABELS = ["Brochure", "Sale deed", "Approved plan", "OC / CC", "Tax receipt", "Price sheet", "EC", "Khata"];

function guessLabel(kind: MediaKind, name: string): string | undefined {
  const n = name.toLowerCase();
  const list = kind === "doc" ? DOC_LABELS : kind === "photo" ? PHOTO_LABELS : [];
  const alias: Record<string, string> = { hall: "Living room", living: "Living room", bed: "Bedroom", bath: "Bathroom", toilet: "Bathroom", washroom: "Bathroom", kitchen: "Kitchen", balcony: "Balcony", view: "View", front: "Exterior", elevation: "Exterior", building: "Exterior", lobby: "Lobby", pool: "Amenities", gym: "Amenities", deed: "Sale deed", brochure: "Brochure", price: "Price sheet", tax: "Tax receipt", khata: "Khata", plan: "Approved plan" };
  for (const [k, v] of Object.entries(alias)) if (n.includes(k) && list.includes(v)) return v;
  return undefined;
}

type Job = { key: string; name: string; progress: number; error?: string };

async function compressImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const max = 2200;
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function upload(file: File, kind: MediaKind, onProgress: (p: number) => void): Promise<MediaRef> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { error?: string } & Partial<MediaRef> = {};
      try { body = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as MediaRef);
      else reject(new Error(body.error || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error — check your connection."));
    xhr.send(fd);
  });
}

export function MediaUploader({ kind, value, onChange }: { kind: MediaKind; value: MediaRef[]; onChange: (v: MediaRef[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [drag, setDrag] = useState(false);
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);

  async function addFiles(files: FileList | File[]) {
    const list = Array.from(files);
    for (const f of list) {
      const key = `${f.name}-${f.size}-${Math.random()}`;
      setJobs((j) => [...j, { key, name: f.name, progress: 0 }]);
      try {
        const prepared = kind === "photo" || kind === "floorplan" ? await compressImage(f) : f;
        const ref = await upload(prepared, kind, (p) => setJobs((j) => j.map((x) => (x.key === key ? { ...x, progress: p } : x))));
        latest.current = [...latest.current, { ...ref, label: guessLabel(kind, f.name) }];
        onChange(latest.current);
        setJobs((j) => j.filter((x) => x.key !== key));
      } catch (e) {
        setJobs((j) => j.map((x) => (x.key === key ? { ...x, error: (e as Error).message } : x)));
      }
    }
  }

  function remove(id: string) {
    onChange(value.filter((m) => m.id !== id));
    fetch(`/api/media/${id}`, { method: "DELETE" }).catch(() => {});
  }
  function setLabel(id: string, label: string) {
    onChange(value.map((m) => (m.id === id ? { ...m, label } : m)));
  }
  function makeCover(id: string) {
    const m = value.find((x) => x.id === id);
    if (m) onChange([m, ...value.filter((x) => x.id !== id)]);
  }

  const isImage = kind === "photo" || kind === "floorplan";
  const Icon = kind === "video" ? Film : kind === "doc" ? FileText : ImagePlus;

  return (
    <section className="flex flex-col gap-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${drag ? "border-accent bg-accent-muted" : "border-border hover:border-strong bg-surface"}`}
      >
        <UploadCloud size={28} className="text-accent" aria-hidden />
        <Text weight="semibold">Drop {NOUN[kind]} here or tap to choose</Text>
        <Text type="supporting" color="secondary">
          {kind === "video" ? "MP4 / MOV up to 300 MB" : kind === "doc" ? "PDF, Word, Excel or images · up to 30 MB" : "JPG / PNG — we optimise them automatically"}
        </Text>
        <input ref={input} type="file" multiple accept={ACCEPT[kind]} className="sr-only"
          onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ""; }} />
      </label>

      {jobs.length > 0 && (
        <ul className="flex flex-col gap-2">
          {jobs.map((j) => (
            <li key={j.key} className="flex flex-col gap-1 rounded-md bg-surface p-2">
              <span className="flex items-center justify-between gap-2">
                <Text size="sm" maxLines={1}>{j.name}</Text>
                {j.error && <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setJobs((x) => x.filter((y) => y.key !== j.key))} />}
              </span>
              {j.error ? <Text size="sm" color="accent">{j.error}</Text> : <ProgressBar label={`Uploading ${j.name}`} isLabelHidden value={j.progress} />}
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && isImage && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((m, i) => (
            <li key={m.id} className="group relative overflow-hidden rounded-md border border-border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.label || m.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              {i === 0 && kind === "photo" && <span className="absolute left-2 top-2"><Badge variant="success" label="Cover" /></span>}
              <span className="absolute right-1.5 top-1.5 flex gap-1">
                {i > 0 && kind === "photo" && <IconButton label="Make cover photo" size="sm" variant="secondary" icon={<Star size={14} />} onClick={() => makeCover(m.id)} />}
                <IconButton label="Remove" size="sm" variant="secondary" icon={<Trash2 size={14} />} onClick={() => remove(m.id)} />
              </span>
              <select
                aria-label="Photo label"
                value={m.label || ""}
                onChange={(e) => setLabel(m.id, e.target.value)}
                className="w-full border-t border-border bg-card px-2 py-1.5 text-sm text-secondary outline-none"
              >
                <option value="">Add a label…</option>
                {(kind === "floorplan" ? ["Floor plan", "Master plan", "Unit plan", "Site plan"] : PHOTO_LABELS).map((l) => <option key={l}>{l}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && !isImage && (
        <ul className="flex flex-col gap-2">
          {value.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-md border border-border bg-card p-2.5">
              <Icon size={20} className="shrink-0 text-accent" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <Text size="sm" weight="medium" maxLines={1}>{m.name}</Text>
                <Text type="supporting" color="secondary">{(m.size / 1048576).toFixed(1)} MB</Text>
              </span>
              {kind === "doc" && (
                <select aria-label="Document type" value={m.label || ""} onChange={(e) => setLabel(m.id, e.target.value)}
                  className="max-w-[9rem] rounded-md border border-border bg-surface px-2 py-1 text-sm">
                  <option value="">Type…</option>
                  {DOC_LABELS.map((l) => <option key={l}>{l}</option>)}
                </select>
              )}
              <IconButton label="Remove" size="sm" variant="ghost" icon={<Trash2 size={16} />} onClick={() => remove(m.id)} />
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && (
        <span className="flex items-center justify-between">
          <Text type="supporting" color="secondary">{value.length} {value.length === 1 ? NOUN[kind].replace(/s$/, "") : NOUN[kind]} uploaded</Text>
          <Button label="Add more" size="sm" variant="ghost" onClick={() => input.current?.click()} />
        </span>
      )}
    </section>
  );
}
