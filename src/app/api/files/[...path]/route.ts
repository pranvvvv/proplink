import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { db, UPLOAD_DIR } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const parts = (await ctx.params).path;
  if (parts.length !== 2 || parts.some((p) => !/^[\w-]+(\.[a-z0-9]+)?$/i.test(p))) return new Response("Not found", { status: 404 });
  const rel = parts.join("/");
  const row = db().prepare("SELECT mime, original_name FROM media WHERE file = ?").get(rel) as { mime: string; original_name: string } | undefined;
  const abs = path.join(UPLOAD_DIR, rel);
  if (!row || !abs.startsWith(UPLOAD_DIR) || !fs.existsSync(abs)) return new Response("Not found", { status: 404 });
  const size = fs.statSync(abs).size;
  const url = new URL(req.url);
  const disp = `${url.searchParams.has("download") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.original_name)}`;
  const base = {
    "Content-Type": row.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Disposition": disp,
    "X-Content-Type-Options": "nosniff",
  };
  const range = req.headers.get("range");
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    let start = m && m[1] ? parseInt(m[1], 10) : 0;
    let end = m && m[2] ? parseInt(m[2], 10) : size - 1;
    if (m && !m[1] && m[2]) { start = size - parseInt(m[2], 10); end = size - 1; }
    if (start >= size || end >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(fs.createReadStream(abs, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(fs.createReadStream(abs)) as ReadableStream;
  return new Response(stream, { headers: { ...base, "Content-Length": String(size) } });
}
