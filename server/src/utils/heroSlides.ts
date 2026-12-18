export interface HeroSlide {
  id: string;
  imageUrl: string;
  imagePublicId: string;
  label: string;
  link: string;
  enabled: boolean;
}

export function buildHeroSlides(raw: unknown, existing: HeroSlide[], files: { path: string; filename: string }[]): HeroSlide[] {
  if (!Array.isArray(raw) || raw.length > 10) throw new Error("Use up to 10 promotional slides");
  const ids = new Set<string>();
  const usedUploads = new Set<number>();
  const slides = raw.map((value) => {
    if (!value || typeof value !== "object") throw new Error("Invalid slide");
    const { id, label, link = "", enabled = true, uploadIndex } = value;
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ids.has(id)) throw new Error("Invalid or duplicate slide ID");
    ids.add(id);
    if (typeof label !== "string" || !label.trim() || label.length > 200) throw new Error("Give each slide a label (up to 200 characters)");
    if (typeof link !== "string" || link.length > 2000 || typeof enabled !== "boolean") throw new Error("Invalid slide settings");
    const href = link.trim();
    if (href && !(/^\/(?!\/)/.test(href) && !/[\\\s]/.test(href))) {
      try { if (!/^https?:$/.test(new URL(href).protocol)) throw new Error(); }
      catch { throw new Error("Slide links must be a site path or an http/https URL"); }
    }
    const old = existing.find((slide) => slide.id === id);
    let image = old;
    if (uploadIndex !== undefined) {
      if (!Number.isInteger(uploadIndex) || !files[uploadIndex] || usedUploads.has(uploadIndex)) throw new Error("Invalid slide upload");
      usedUploads.add(uploadIndex);
      image = { ...old, imageUrl: files[uploadIndex].path, imagePublicId: files[uploadIndex].filename } as HeroSlide;
    }
    if (!image?.imageUrl || !image.imagePublicId) throw new Error("Upload an image for every new slide");
    return { id, label: label.trim(), link: href, enabled, imageUrl: image.imageUrl, imagePublicId: image.imagePublicId };
  });
  if (usedUploads.size !== files.length) throw new Error("Some uploaded images are missing slide details");
  return slides;
}
