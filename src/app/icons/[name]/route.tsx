import { ImageResponse } from "next/og";

const SIZES: Record<string, { size: number; pad: number }> = {
  "192": { size: 192, pad: 0 },
  "512": { size: 512, pad: 0 },
  "maskable-512": { size: 512, pad: 0.2 }, // content stays inside the maskable safe zone
};

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const spec = SIZES[(await params).name];
  if (!spec) return new Response("Not found", { status: 404 });
  const { size, pad } = spec;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(circle at 50% 0%, rgba(255,214,150,.45), #0b0a0d 65%)" }}>
        <div style={{ display: "flex", fontSize: size * (0.42 - pad * 0.6), color: "#ffcf6b", fontWeight: 700, letterSpacing: -2 }}>MB</div>
      </div>
    ),
    { width: size, height: size },
  );
}
