import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(circle at 50% 0%, rgba(255,214,150,.45), #0b0a0d 65%)", color: "#ffcf6b", fontSize: 76, fontWeight: 700 }}>
        MB
      </div>
    ),
    size,
  );
}
