export type BookFormat = "physical" | "ebook";
export interface PricedBook {
  bookType: "physical" | "ebook" | "both";
  price: number; salePrice?: number; pdfPrice?: number; pdfSalePrice?: number;
}
export const defaultFormat = (book: PricedBook): BookFormat => book.bookType === "ebook" ? "ebook" : "physical";
export function formatPrice(book: PricedBook, format: unknown): number {
  if (format !== "physical" && format !== "ebook") throw new Error("Choose Printed or PDF");
  if (book.bookType !== "both" && book.bookType !== format) throw new Error("Selected format is unavailable");
  const regular = format === "ebook" ? (book.pdfPrice ?? (book.bookType === "ebook" ? book.price : undefined)) : book.price;
  const sale = format === "ebook" ? (book.pdfPrice === undefined && book.bookType === "ebook" ? book.salePrice : book.pdfSalePrice) : book.salePrice;
  if (regular === undefined || !Number.isFinite(regular) || regular < 0) throw new Error("Price is not configured for this format");
  if (sale !== undefined && (!Number.isFinite(sale) || sale <= 0 || sale >= regular)) throw new Error("Sale price must be positive and lower than regular price");
  return sale ?? regular;
}
export function validatePdfPricing(book: PricedBook): void {
  if (!["physical", "ebook", "both"].includes(book.bookType)) throw new Error("Invalid book type");
  formatPrice(book, defaultFormat(book));
  if (book.bookType === "both") formatPrice(book, "ebook");
}
