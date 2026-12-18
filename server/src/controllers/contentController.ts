import { Response } from "express";
import { AuthRequest } from "../middleware/protect";
import ContactMessage from "../models/ContactMessage";
import SiteContent from "../models/SiteContent";
import cloudinary from "../config/cloudinary";
import { buildHeroSlides } from "../utils/heroSlides";

const getContentDocument = () => SiteContent.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true });

export const getPublicContent = async (_req: AuthRequest, res: Response) => {
  try { res.json({ success: true, content: await getContentDocument() }); }
  catch { res.status(500).json({ success: false, message: "உள்ளடக்கத்தை ஏற்ற முடியவில்லை" }); }
};

export const updateSiteContent = async (req: AuthRequest, res: Response) => {
  const uploads = (req.files || {}) as Record<string, Express.Multer.File[]>;
  const newFiles = [...(uploads.heroImage || []), ...(uploads.heroSlides || []), ...(uploads.ownerImage || []), ...(uploads.signatureImage || [])];
  let committed = false;
  try {
    const { about, footer, hero, announcement } = req.body;
    const updates: Record<string, unknown> = {};
    for (const [section, rawValues] of Object.entries({ about, footer, hero })) {
      let values = rawValues;
      if (typeof values === "string") { try { values = JSON.parse(values); } catch { values = undefined; } }
      if (!values || typeof values !== "object") continue;
      for (const [field, value] of Object.entries(values as Record<string, unknown>)) {
        if (section === "about" && ["ownerImageUrl", "ownerImagePublicId", "signatureImageUrl", "signatureImagePublicId"].includes(field)) continue;
        if (typeof value === "string" && (section !== "hero" || ["badge", "heading", "description", "primaryButton", "secondaryButton"].includes(field))) updates[`${section}.${field}`] = value.trim();
      }
    }
    let announcementValues = announcement;
    if (typeof announcementValues === "string") { try { announcementValues = JSON.parse(announcementValues); } catch { announcementValues = undefined; } }
    if (announcementValues && typeof announcementValues === "object") {
      const data = announcementValues as Record<string, unknown>;
      if (Array.isArray(data.messages)) updates["announcement.messages"] = data.messages.map(String).map((item) => item.trim()).filter(Boolean);
      if (typeof data.enabled === "boolean") updates["announcement.enabled"] = data.enabled;
      const speed = Number(data.speed); const fontSize = Number(data.fontSize);
      if (Number.isFinite(speed)) updates["announcement.speed"] = Math.min(120, Math.max(5, speed));
      if (Number.isFinite(fontSize)) updates["announcement.fontSize"] = Math.min(24, Math.max(10, fontSize));
      if (typeof data.textColor === "string") updates["announcement.textColor"] = data.textColor;
      if (typeof data.backgroundColor === "string") updates["announcement.backgroundColor"] = data.backgroundColor;
    }
    const current = await getContentDocument();
    const file = uploads.heroImage?.[0];
    const removedImages: string[] = [];
    let heroValues;
    try { heroValues = typeof hero === "string" ? JSON.parse(hero) : hero; }
    catch { throw new Error("Invalid hero settings"); }
    if (heroValues?.slides !== undefined) {
      const oldSlides = current?.hero?.slides?.map((slide) => slide.toObject()) || [];
      const slides = buildHeroSlides(heroValues.slides, oldSlides, uploads.heroSlides || []);
      updates["hero.slides"] = slides;
      const retained = new Set(slides.map((slide) => slide.imagePublicId));
      removedImages.push(...oldSlides.filter((slide) => !retained.has(slide.imagePublicId)).map((slide) => slide.imagePublicId));
    } else if (uploads.heroSlides?.length) throw new Error("Slide details are required");
    if (file) {
      if (current?.hero?.imagePublicId) removedImages.push(current.hero.imagePublicId);
      updates["hero.imageUrl"] = file.path;
      updates["hero.imagePublicId"] = file.filename;
    }
    const ownerImage = uploads.ownerImage?.[0];
    if (ownerImage) {
      if (current?.about?.ownerImagePublicId) removedImages.push(current.about.ownerImagePublicId);
      updates["about.ownerImageUrl"] = ownerImage.path;
      updates["about.ownerImagePublicId"] = ownerImage.filename;
    }
    const signatureImage = uploads.signatureImage?.[0];
    if (signatureImage) {
      if (current?.about?.signatureImagePublicId) removedImages.push(current.about.signatureImagePublicId);
      updates["about.signatureImageUrl"] = signatureImage.path;
      updates["about.signatureImagePublicId"] = signatureImage.filename;
    }
    const content = await SiteContent.findOneAndUpdate({ key: "main" }, { $set: updates, $setOnInsert: { key: "main" } }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true });
    committed = true;
    await Promise.allSettled(removedImages.map((id) => cloudinary.uploader.destroy(id)));
    res.json({ success: true, message: "இணையதள உள்ளடக்கம் புதுப்பிக்கப்பட்டது", content });
  } catch (error) {
    if (!committed) await Promise.allSettled(newFiles.map((file) => cloudinary.uploader.destroy(file.filename)));
    res.status(400).json({ success: false, message: error instanceof Error ? error.message : "Unable to update website content" });
  }
};

export const getContactMessages = async (_req: AuthRequest, res: Response) => {
  try { res.json({ success: true, messages: await ContactMessage.find().sort({ createdAt: -1 }).limit(200) }); }
  catch { res.status(500).json({ success: false, message: "தொடர்புச் செய்திகளை ஏற்ற முடியவில்லை" }); }
};

export const updateContactStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!["new", "read", "resolved"].includes(status)) { res.status(400).json({ success: false, message: "தவறான நிலை" }); return; }
    const message = await ContactMessage.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
    if (!message) { res.status(404).json({ success: false, message: "செய்தி கிடைக்கவில்லை" }); return; }
    res.json({ success: true, message });
  } catch { res.status(500).json({ success: false, message: "நிலையை மாற்ற முடியவில்லை" }); }
};

export const deleteContactMessage = async (req: AuthRequest, res: Response) => {
  try {
    const message = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!message) { res.status(404).json({ success: false, message: "செய்தி கிடைக்கவில்லை" }); return; }
    res.json({ success: true, message: "தொடர்புச் செய்தி நீக்கப்பட்டது" });
  } catch { res.status(500).json({ success: false, message: "செய்தியை நீக்க முடியவில்லை" }); }
};
