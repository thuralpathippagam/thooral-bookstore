import type { BookImage } from "../services/bookService";

export type BookImageSelection =
  | { kind: "existing"; image: BookImage }
  | { kind: "upload"; file: File; previewUrl: string };

interface LegacyCoverImage {
  url?: string;
  secure_url?: string;
  publicId?: string;
  public_id?: string;
}

export const getBookImages = (book: {
  images?: BookImage[];
  coverImage?: LegacyCoverImage | string;
}): BookImage[] => {
  if (book.images?.length) return book.images;
  if (typeof book.coverImage === "string" && book.coverImage) {
    return [{ url: book.coverImage, publicId: "" }];
  }
  if (book.coverImage && typeof book.coverImage === "object") {
    const url = book.coverImage.url || book.coverImage.secure_url;
    if (url) return [{ url, publicId: book.coverImage.publicId || book.coverImage.public_id || "" }];
  }
  return [];
};

export const cloudinaryImageUrl = (url: string, width: number): string => {
  if (!url.includes("res.cloudinary.com/") || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`);
};
