import { ImageResponse } from "next/og";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center", background: "#0F766E", borderRadius: 14 }}>
        <svg width="40" height="40" viewBox="0 0 32 32"><path d="M6 15 16 7l10 8v11a1 1 0 0 1-1 1h-6v-7h-6v7H7a1 1 0 0 1-1-1z" fill="none" stroke="white" strokeWidth="2.6" strokeLinejoin="round" /><circle cx="24" cy="7.5" r="3" fill="white" /></svg>
      </div>
    ),
    size,
  );
}
