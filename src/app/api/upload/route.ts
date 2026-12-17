import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { db, now, UPLOAD_DIR } from "@/lib/db";
import { json, fail, requireUser } from "@/lib/http";
import type { MediaKind, MediaRef } from "@/lib/listing/schema";

export const runtime = "nodejs";

const LIMITS: Record<MediaKind, number> = { photo: 15, floorplan: 15, video: 300, doc: 30 }; // MB
const DOC_TYPES = new Set([
  "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/avif": "avif",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv", "video/3gpp": "3gp",
  "application/pdf": "pdf", "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt", "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

function allowed(kind: MediaKind, mime: string) {
  if (kind === "photo" || kind === "floorplan") return mime.startsWith("image/");
  if (kind === "video") return mime.startsWith("video/");
  return DOC_TYPES.has(mime) || mime.startsWith("image/");
}

export async function POST(req: Request) {
  const r = await requireUser({ active: true });
  if ("res" in r) return r.res;
  const form = await req.formData().catch(() => null);
  if (!form) return fail("Upload failed — please try again.");
  const kind = String(form.get("kind") || "") as MediaKind;
  const file = form.get("file");
  if (!(kind in LIMITS)) return fail("Unknown upload type.");
  if (!(file instanceof File)) return fail("No file received.");
  const mime = file.type || "application/octet-stream";
  if (!allowed(kind, mime)) {
    return fail(kind === "video" ? "Please upload a video file (MP4, MOV, WEBM)." : kind === "doc" ? "Documents must be PDF, Word, Excel, PowerPoint or images." : "Please upload an image (JPG, PNG, WEBP).");
  }
  if (file.size > LIMITS[kind] * 1024 * 1024) return fail(`That file is too large. Max ${LIMITS[kind]} MB for ${kind === "doc" ? "documents" : kind + "s"}.`);
  const id = nanoid();
  const ext = EXT[mime] || (path.extname(file.name).slice(1).replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin");
  const rel = `${r.user.id}/${id}.${ext}`;
  await fs.mkdir(path.join(UPLOAD_DIR, r.user.id), { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, rel), Buffer.from(await file.arrayBuffer()));
  const name = (file.name || `file.${ext}`).slice(0, 200);
  db().prepare("INSERT INTO media (id, user_id, listing_id, kind, file, original_name, mime, size, label, sort, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, NULL, 0, ?)")
    .run(id, r.user.id, kind, rel, name, mime, file.size, now());
  const ref: MediaRef = { id, kind, url: `/api/files/${rel}`, name, mime, size: file.size };
  return json(ref);
}
