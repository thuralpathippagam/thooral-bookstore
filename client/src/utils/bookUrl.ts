export const bookSlug = (title: string): string =>
  title.normalize("NFC").toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "book";

export const getBookUrl = (book: { _id: string; slug?: string }): string =>
  `/books/${encodeURIComponent(book.slug || book._id)}`;
