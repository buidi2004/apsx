import { NextResponse } from "next/server";
import { resolveBackendInternalUrl } from "@/lib/backend-url";

const backendUrl = resolveBackendInternalUrl();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json({ result: { obj: [] } });
  }

  const lower = q.toLowerCase();

  try {
    const [prodRes, artRes, campRes, polRes] = await Promise.all([
      fetch(
        `${backendUrl}/api/public/products?search=${encodeURIComponent(q)}&page=1&pageSize=5`,
        { cache: "no-store" }
      ).catch(() => null),
      fetch(`${backendUrl}/api/public/articles?section=listing`, {
        cache: "no-store",
      }).catch(() => null),
      fetch(`${backendUrl}/api/public/campaigns`, { cache: "no-store" }).catch(
        () => null
      ),
      fetch(`${backendUrl}/api/public/warranty-policies`, {
        cache: "no-store",
      }).catch(() => null),
    ]);

    const obj: Array<{ type: string; items: unknown[] }> = [];

    if (prodRes?.ok) {
      const pJson = await prodRes.json();
      const items = (pJson.items || []).map(
        (p: { name: string; slug: string; thumbnailUrl?: string }) => ({
          title: p.name,
          url: `/vn/${p.slug}`,
          img: p.thumbnailUrl || "",
        })
      );
      if (items.length > 0) obj.push({ type: "product", items });
    }

    if (artRes?.ok) {
      const aJson = await artRes.json();
      const items = (Array.isArray(aJson) ? aJson : [])
        .filter(
          (a: { title?: string; tag?: string }) =>
            a.title?.toLowerCase().includes(lower) ||
            a.tag?.toLowerCase().includes(lower)
        )
        .slice(0, 5)
        .map((a: { title: string; href: string; img?: string }) => ({
          title: a.title,
          url: a.href,
          img: a.img || "",
        }));
      if (items.length > 0) obj.push({ type: "article", items });
    }

    if (campRes?.ok) {
      const cJson = await campRes.json();
      const items = (Array.isArray(cJson) ? cJson : [])
        .filter((c: { title?: string }) =>
          c.title?.toLowerCase().includes(lower)
        )
        .slice(0, 5)
        .map((c: { title: string; ctaLink?: string }) => ({
          title: c.title,
          url: c.ctaLink || "/vn/events",
        }));
      if (items.length > 0) obj.push({ type: "campaign", items });
    }

    if (polRes?.ok) {
      const wJson = await polRes.json();
      const items = (Array.isArray(wJson) ? wJson : [])
        .filter(
          (w: { title?: string; description?: string }) =>
            w.title?.toLowerCase().includes(lower) ||
            w.description?.toLowerCase().includes(lower)
        )
        .slice(0, 4)
        .map((w: { title: string }) => ({
          title: w.title,
          url: "/vn/support",
        }));
      if (items.length > 0) obj.push({ type: "faq", items });
    }

    return NextResponse.json({ result: { obj }, source: "rogadmin" });
  } catch (err) {
    return NextResponse.json({ result: { obj: [] }, error: String(err) });
  }
}
