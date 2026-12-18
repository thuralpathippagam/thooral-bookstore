import mongoose from "mongoose";
import cloudinary from "../config/cloudinary";

export interface StoredBookImage {
  url: string;
  publicId?: string;
}

interface LegacyCoverImage {
  url?: string;
  secure_url?: string;
  publicId?: string;
  public_id?: string;
}

interface BookImageRecord {
  images?: StoredBookImage[];
  coverImage?: string | LegacyCoverImage;
}

export const getBookImages = (book: BookImageRecord): StoredBookImage[] => {
  const images = Array.isArray(book.images)
    ? book.images.filter((image): image is StoredBookImage => Boolean(image && typeof image.url === "string" && image.url))
    : [];
  if (images.length) return images;

  const cover = book.coverImage;
  if (typeof cover === "string" && cover) return [{ url: cover }];
  if (cover && typeof cover === "object") {
    const url = cover.url || cover.secure_url;
    if (url) return [{ url, publicId: cover.publicId || cover.public_id }];
  }
  return [];
};

export const serializeBookImages = <T extends BookImageRecord>(book: T) => {
  const record = book instanceof mongoose.Document ? book.toObject() as T : book;
  return { ...record, images: getBookImages(record) };
};

export const resolveBookImages = (
  currentImages: StoredBookImage[],
  files: Express.Multer.File[],
  rawOrder: unknown
): StoredBookImage[] => {
  if (files.length > 5) throw new Error("A book can have at most 5 images");
  const uploadedImages = files.map((file) => ({ url: file.path, publicId: file.filename }));
  if (rawOrder === undefined) {
    const result = uploadedImages.length ? uploadedImages : currentImages;
    if (result.length > 5) throw new Error("A book can have at most 5 images");
    return result;
  }

  let order: unknown;
  try {
    order = typeof rawOrder === "string" ? JSON.parse(rawOrder) : rawOrder;
  } catch {
    throw new Error("Invalid image order");
  }
  if (!Array.isArray(order) || order.length > 5) throw new Error("A book can have at most 5 images");

  const usedExisting = new Set<number>();
  const usedUploads = new Set<number>();
  const result = order.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid image order");
    const selection = item as { type?: unknown; publicId?: unknown; url?: unknown; index?: unknown };
    if (selection.type === "upload") {
      if (!Number.isInteger(selection.index)) throw new Error("Invalid uploaded image reference");
      const index = selection.index as number;
      if (index < 0 || index >= uploadedImages.length || usedUploads.has(index)) throw new Error("Invalid uploaded image reference");
      usedUploads.add(index);
      return uploadedImages[index];
    }
    if (selection.type === "existing") {
      const index = currentImages.findIndex((image, imageIndex) => {
        if (usedExisting.has(imageIndex)) return false;
        if (typeof selection.publicId === "string" && selection.publicId) return image.publicId === selection.publicId;
        return typeof selection.url === "string" && image.url === selection.url;
      });
      if (index === -1) throw new Error("An existing image is not part of this book");
      usedExisting.add(index);
      return currentImages[index];
    }
    throw new Error("Invalid image order");
  });
  if (usedUploads.size !== uploadedImages.length) throw new Error("Every uploaded image must be included in the gallery");
  return result;
};

export const cleanupUploadedBookImages = async (files: Express.Multer.File[] = []): Promise<void> => {
  await Promise.all(files.map(async (file) => {
    if (!file.filename) return;
    try {
      await cloudinary.uploader.destroy(file.filename);
    } catch (error) {
      console.error("Failed to clean up uploaded book image:", error);
    }
  }));
};

export const deleteBookImagesFromCloudinary = async (images: StoredBookImage[]): Promise<void> => {
  const publicIds = images.map((image) => image.publicId).filter((id): id is string => Boolean(id));
  if (!publicIds.length) return;
  try {
    await cloudinary.api.delete_resources(publicIds);
  } catch (error) {
    console.error("Failed to clean up removed book images:", error);
  }
};
