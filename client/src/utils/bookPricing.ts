export type BookFormat = "physical" | "ebook";
type PricedBook = { bookType: "physical" | "ebook" | "both"; price: number; salePrice?: number; pdfPrice?: number; pdfSalePrice?: number };
export const defaultFormat = (book: PricedBook): BookFormat => book.bookType === "ebook" ? "ebook" : "physical";
export const regularPrice = (book: PricedBook, format: BookFormat) => format === "ebook" ? book.pdfPrice ?? (book.bookType === "ebook" ? book.price : undefined) : book.price;
export const formatPrice = (book: PricedBook, format: BookFormat) => format === "ebook" ? (book.pdfPrice === undefined && book.bookType === "ebook" ? book.salePrice : book.pdfSalePrice) ?? regularPrice(book, format) ?? 0 : book.salePrice ?? book.price;
export const formatLabel = (format: BookFormat) => format === "ebook" ? "PDF" : "Printed";
