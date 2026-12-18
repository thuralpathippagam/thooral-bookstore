import api from "../api/axios";

export interface CheckoutOrder {
  id: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
}

export interface CustomerOrderItem {
  book?: { _id: string; title: string; slug?: string } | string;
  selectedFormat?: "physical" | "ebook";
  title: string;
  quantity: number;
  price: number;
  image?: string;
}

export interface CustomerOrder {
  _id: string;
  items: CustomerOrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
  paymentStatus: "pending" | "processing" | "paid" | "failed" | "refunded";
  orderStatus: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  shippingAddress?: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  createdAt: string;
}

export interface CreateOrderResponse {
  order: CheckoutOrder;
  razorpay: {
    key: string;
    orderId: string;
    amount: number | string;
    currency: string;
  };
}

export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export const createOrder = async (
  addressId: string,
  couponCode: string | undefined,
  policiesAccepted: boolean
): Promise<CreateOrderResponse> => {
  const response = await api.post<CreateOrderResponse>("/orders/create", {
    addressId,
    couponCode: couponCode || undefined,
    policiesAccepted, policyVersion: "2026-09-20",
  });
  return response.data;
};

export const verifyPayment = async (payment: RazorpaySuccessResponse) => {
  const response = await api.post("/orders/verify-payment", payment);
  return response.data;
};

export const getMyOrders = async (): Promise<CustomerOrder[]> => {
  const response = await api.get<{ orders: CustomerOrder[] }>("/orders/my-orders");
  return response.data.orders;
};
