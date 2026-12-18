import { defaultFormat, type BookFormat } from "../utils/bookPricing";
import api from "../api/axios";

export interface AddToCartData {
  bookId: string;
  quantity?: number;
  selectedFormat: BookFormat;
}

export interface CartBook {
  _id: string;
  slug?: string;
  title: string;
  author: string;
  images?: { url: string; publicId?: string }[];
  coverImage?: { url?: string; secure_url?: string; publicId?: string; public_id?: string } | string;
  price: number;
  salePrice?: number;
  pdfPrice?: number;
  pdfSalePrice?: number;
  stock: number;
  bookType: "physical" | "ebook" | "both";
  isDiaryCalendar?: boolean;
}

export interface CartData {
  _id: string;
  cartItems: { book: CartBook; quantity: number; selectedFormat: BookFormat }[];
}

const GUEST_CART_KEY = "thooral_guest_cart";

const normalizeCart = (cart: CartData): CartData => ({
  ...cart,
  cartItems: Array.isArray(cart?.cartItems)
    ? cart.cartItems.filter((item) => Boolean(item?.book?._id && item.quantity > 0)).map((item) => ({ ...item, selectedFormat: item.selectedFormat ?? defaultFormat(item.book) }))
    : [],
});

export const getGuestCart = (): CartData => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]");
    const cart = normalizeCart({ _id: "guest", cartItems: Array.isArray(items) ? items : [] });
    if (cart.cartItems.length !== (Array.isArray(items) ? items.length : 0)) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart.cartItems));
    return cart;
  } catch {
    return { _id: "guest", cartItems: [] };
  }
};

const saveGuestCart = (cart: CartData) => {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart.cartItems));
  window.dispatchEvent(new Event("guest-cart-updated"));
  return cart;
};

export const addToGuestCart = (book: CartBook, quantity = 1, selectedFormat: BookFormat = defaultFormat(book)): CartData => {
  const cart = getGuestCart();
  const existing = cart.cartItems.find((item) => item.book._id === book._id && item.selectedFormat === selectedFormat);
  if (existing) existing.quantity = Math.min(existing.quantity + quantity, selectedFormat === "ebook" ? 1 : book.stock);
  else cart.cartItems.push({ book, selectedFormat, quantity: Math.min(quantity, selectedFormat === "ebook" ? 1 : book.stock) });
  return saveGuestCart(cart);
};

export const updateGuestCartItem = (bookId: string, quantity: number, selectedFormat: BookFormat): CartData => {
  const cart = getGuestCart();
  const item = cart.cartItems.find((entry) => entry.book._id === bookId && entry.selectedFormat === selectedFormat);
  if (item) item.quantity = selectedFormat === "ebook" ? 1 : quantity;
  return saveGuestCart(cart);
};

export const removeFromGuestCart = (bookId: string, selectedFormat: BookFormat): CartData => {
  const cart = getGuestCart();
  cart.cartItems = cart.cartItems.filter((item) => item.book._id !== bookId || item.selectedFormat !== selectedFormat);
  return saveGuestCart(cart);
};

export const mergeGuestCart = async () => {
  const guestCart = getGuestCart();
  const remaining: CartData["cartItems"] = [];
  for (const item of guestCart.cartItems) {
    try { await addToCart({ bookId: item.book._id, quantity: item.quantity, selectedFormat: item.selectedFormat }); }
    catch { remaining.push(item); }
  }
  if (guestCart.cartItems.length) saveGuestCart({ _id: "guest", cartItems: remaining });
};

export const addToCart = async (
  data: AddToCartData
) => {
  const response = await api.post(
    "/cart/add",
    data
  );

  window.dispatchEvent(new Event("cart-updated"));
  return response.data;
};

export const getCart = async (): Promise<CartData> => {
  const response = await api.get("/cart");

  return normalizeCart(response.data.cart);
};

export const updateCartItem = async (
  bookId: string,
  quantity: number,
  selectedFormat: BookFormat
): Promise<CartData> => {
  const response = await api.put(
    `/cart/${bookId}`,
    {
      quantity,
      selectedFormat,
    }
  );

  window.dispatchEvent(new Event("cart-updated"));
  return normalizeCart(response.data.cart);
};

export const removeFromCart = async (
  bookId: string,
  selectedFormat: BookFormat
): Promise<CartData> => {
  const response = await api.delete(
    `/cart/${bookId}`, { params: { selectedFormat } }
  );

  window.dispatchEvent(new Event("cart-updated"));
  return normalizeCart(response.data.cart);
};

export const clearCart = async () => {
  const response = await api.delete(
    "/cart"
  );

  window.dispatchEvent(new Event("cart-updated"));
  return response.data.cart;
};
