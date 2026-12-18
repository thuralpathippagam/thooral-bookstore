import api from "../api/axios";

export interface BookImage {
  url: string;
  publicId?: string;
  _id?: string;
}

export interface BookCategory {
  _id: string;
  name: string;
  slug: string;
}

export interface Book {
  _id: string;
  title: string;
  slug: string;
  author: string;
  searchAliases?: string[];
  bookKind?: "single" | "collection";
  publisher?: string;
  isbn?: string;
  description: string;

  category?: BookCategory;

  images?: BookImage[];
  coverImage?: BookImage | string | { secure_url?: string; public_id?: string };

  bookType: "physical" | "ebook" | "both";

  price: number;
  salePrice?: number;
  pdfPrice?: number;
  pdfSalePrice?: number;

  stock: number;

  language: string;
  pages?: number;

  isFeatured: boolean;
  isNewLaunch?: boolean;
  isUpcoming?: boolean;
  isDiaryCalendar?: boolean;
  publicationDate?: string;
  isActive?: boolean;
  averageRating?: number;
  reviewCount?: number;
}

interface BooksResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  pages: number;
  books: Book[];
}

interface BookResponse {
  success: boolean;
  book: Book;
}

export interface BookFilters {
  bookKind?: "single" | "collection";
  bookType?: "physical" | "ebook" | "both";
  upcoming?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "title_asc";
  search?: string;
  category?: string;
  language?: string;
  page?: number;
  limit?: number;
}

// Home page
export const getFeaturedBooks =
  async (): Promise<Book[]> => {
    const response =
      await api.get<BooksResponse>(
        "/books?featured=true&limit=8"
      );

    return response.data.books;
  };

export const getUpcomingBooks = async (): Promise<Book[]> => (await api.get<BooksResponse>("/books?upcoming=true&limit=8")).data.books;

export const getNewLaunchBooks = async (): Promise<Book[]> => (await api.get<BooksResponse>("/books?newLaunch=true&limit=8")).data.books;

export const getDiaryCalendarBooks = async (): Promise<Book[]> => (await api.get<BooksResponse>("/books?diaryCalendar=true&limit=50")).data.books;



  //get book

  export const getBooks = async (
  filters: BookFilters = {},
  signal?: AbortSignal
): Promise<BooksResponse> => {
  const response = await api.get<BooksResponse>(
    "/books",
    {
      params: filters,
      signal,
    }
  );

  return response.data;
};

//get book by id

export const getBookById = async (
  id: string
): Promise<Book> => {
  const response = await api.get<BookResponse>(
    `/books/${encodeURIComponent(id)}`
  );

  return response.data.book;
};

export const subscribeBookNotify = async (
  id: string,
  payload: { email?: string; format?: "physical" | "ebook" | "any" }
): Promise<{ success: boolean; alreadySubscribed?: boolean; email?: string; message: string }> => {
  const response = await api.post(`/books/${encodeURIComponent(id)}/notify-me`, payload);
  return response.data;
};

export const getBookNotifyStatus = async (
  id: string,
  email?: string
): Promise<{ success: boolean; subscribed: boolean; email?: string }> => {
  const response = await api.get(`/books/${encodeURIComponent(id)}/notify-me/status`, {
    params: email ? { email } : undefined,
  });
  return response.data;
};
