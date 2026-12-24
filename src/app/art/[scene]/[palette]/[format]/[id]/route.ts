import { renderArt } from "@/server/art";

export async function GET(_: Request, { params }: { params: Promise<{ scene: string; palette: string; format: string; id: string }> }) {
  const { scene, palette, format, id } = await params;
  const svg = format === "poster" || format === "backdrop" ? renderArt(id, scene, palette, format) : null;
  if (!svg) return new Response("Not found", { status: 404 });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" } });
}
