import { ImageResponse } from "next/og";

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const n = Math.min(1024, Math.max(16, parseInt((await ctx.params).size, 10) || 192));
  return new ImageResponse(
    (
      <div style={{ width: n, height: n, display: "flex", alignItems: "center", justifyContent: "center", background: "#0F766E" }}>
        <svg width={n * 0.62} height={n * 0.62} viewBox="0 0 32 32">
          <path d="M6 15 16 7l10 8v11a1 1 0 0 1-1 1h-6v-7h-6v7H7a1 1 0 0 1-1-1z" fill="none" stroke="white" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="24" cy="7.5" r="3" fill="white" />
        </svg>
      </div>
    ),
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=604800" } },
  );
}
