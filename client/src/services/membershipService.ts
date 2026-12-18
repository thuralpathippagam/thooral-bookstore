import api from "../api/axios";

export type DurationUnit = "days" | "months" | "years";
export type DiscountType = "percentage" | "fixed";
export type DiscountScope = "all_books" | "selected_books" | "selected_categories";
export type MembershipStatus = "pending" | "active" | "expired" | "cancelled" | "failed";

export interface SubscriptionPlan {
  _id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  durationValue: number;
  durationUnit: DurationUnit;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  discountScope: DiscountScope;
  eligibleBookIds: string[];
  eligibleCategoryIds: string[];
  benefits: string[];
  isActive: boolean;
  displayOrder: number;
  referenceCount?: number;
  createdAt?: string;
}

export interface MembershipRecord {
  _id: string;
  userId: string | { _id: string; name: string; email: string; phone?: string };
  subscriptionPlanId: string;
  planSnapshot: {
    name: string;
    slug: string;
    description?: string;
    price: number;
    currency: string;
    durationValue: number;
    durationUnit: DurationUnit;
    discountType: DiscountType;
    discountValue: number;
    maxDiscountAmount?: number;
    discountScope: DiscountScope;
    benefits: string[];
  };
  startDate?: string;
  endDate?: string;
  status: MembershipStatus;
  paymentId?:
    | string
    | {
        _id: string;
        razorpayOrderId: string;
        razorpayPaymentId?: string;
        amount: number;
        paymentStatus: string;
        verifiedAt?: string;
      };
  isRenewal: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  createdAt: string;
}

export interface SubscriptionPaymentRecord {
  _id: string;
  userId: string | { _id: string; name: string; email: string };
  membershipId:
    | string
    | { _id: string; planSnapshot?: { name: string }; status?: string; startDate?: string; endDate?: string };
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amount: number;
  currency: string;
  paymentStatus: "pending" | "processing" | "paid" | "failed" | "refunded";
  paymentMethod: string;
  failureReason?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface SubscriptionSettingsData {
  _id?: string;
  membershipEnabled: boolean;
  membershipTitle: string;
  membershipDescription: string;
  defaultCurrency: string;
  membershipTerms: string;
  allowCouponStacking: boolean;
  emailSettings: {
    senderName: string;
    senderEmail: string;
    defaultLanguage: "ta" | "en";
    enabledEvents: {
      purchaseInitiated: boolean;
      paymentSuccess: boolean;
      paymentFailed: boolean;
      membershipActivated: boolean;
      expiringSoon: boolean;
      membershipExpired: boolean;
      membershipRenewed: boolean;
      membershipCancelled: boolean;
      paymentReceipt: boolean;
    };
    reminderDays: number[];
    customSubjects?: Record<string, string>;
  };
}

export interface MembershipDiscountPreview {
  eligible: boolean;
  membershipId?: string;
  planName?: string;
  discountType?: DiscountType;
  discountValue?: number;
  eligibleSubtotal: number;
  membershipDiscount: number;
  allowCouponStacking: boolean;
}

export interface EmailLogRecord {
  _id: string;
  recipientEmail: string;
  eventType: string;
  language: "ta" | "en";
  subject: string;
  status: "sent" | "failed" | "skipped";
  attempts: number;
  errorMessage?: string;
  sentAt?: string;
  createdAt: string;
}

export interface AdminMembershipDashboardData {
  stats: {
    totalMembers: number;
    activeMembers: number;
    expiredMembers: number;
    newSubscriptions: number;
    monthlyRevenue: number;
    annualRevenue: number;
    totalRevenue: number;
  };
  recentPayments: SubscriptionPaymentRecord[];
  upcomingExpirations: MembershipRecord[];
}

// Customer APIs
export const getPublicMembershipPlans = async () =>
  (
    await api.get<{
      success: boolean;
      settings: Partial<SubscriptionSettingsData>;
      plans: SubscriptionPlan[];
    }>("/membership/plans")
  ).data;

export const getMyMembership = async () =>
  (
    await api.get<{
      success: boolean;
      accountType: "general" | "subscriber";
      activeMembership: MembershipRecord | null;
      latestMembership: MembershipRecord | null;
      settings: Partial<SubscriptionSettingsData>;
    }>("/membership/my-membership")
  ).data;

export const getMyMembershipHistory = async () =>
  (
    await api.get<{
      success: boolean;
      memberships: MembershipRecord[];
      payments: SubscriptionPaymentRecord[];
    }>("/membership/history")
  ).data;

export const previewCartMembershipDiscount = async () =>
  (await api.post<{ success: boolean } & MembershipDiscountPreview>("/membership/discount-preview")).data;

export const createMembershipCheckout = async (planId: string) =>
  (
    await api.post<{
      success: boolean;
      membershipId: string;
      plan: { _id: string; name: string; price: number; currency: string };
      razorpay: { key: string; orderId: string; amount: number; currency: string };
    }>("/membership/checkout", { planId })
  ).data;

export const verifyMembershipPayment = async (payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) =>
  (
    await api.post<{
      success: boolean;
      message: string;
      membership: MembershipRecord;
      payment: SubscriptionPaymentRecord;
    }>("/membership/verify-payment", payload)
  ).data;

// Admin APIs
export const getAdminMembershipDashboard = async () =>
  (await api.get<{ success: boolean } & AdminMembershipDashboardData>("/admin/membership-dashboard")).data;

export const getAdminMemberships = async (params: {
  status?: string;
  search?: string;
  expiringWithinDays?: string;
  page?: number;
  limit?: number;
}) =>
  (
    await api.get<{
      success: boolean;
      memberships: MembershipRecord[];
      total: number;
      page: number;
      pages: number;
    }>("/admin/memberships", { params })
  ).data;

export const getAdminMembershipDetail = async (id: string) =>
  (
    await api.get<{
      success: boolean;
      membership: MembershipRecord;
      payments: SubscriptionPaymentRecord[];
      auditLogs: Array<{
        _id: string;
        action: string;
        adminId?: { name: string; email: string };
        details?: Record<string, unknown>;
        createdAt: string;
      }>;
    }>(`/admin/memberships/${encodeURIComponent(id)}`)
  ).data;

export const cancelAdminMembership = async (id: string, reason: string) =>
  (await api.patch<{ success: boolean; membership: MembershipRecord }>(`/admin/memberships/${encodeURIComponent(id)}/cancel`, { reason })).data;

export const getAdminSubscriptionPlans = async () =>
  (await api.get<{ success: boolean; plans: SubscriptionPlan[] }>("/admin/subscription-plans")).data;

export const createAdminSubscriptionPlan = async (payload: Partial<SubscriptionPlan>) =>
  (await api.post<{ success: boolean; plan: SubscriptionPlan }>("/admin/subscription-plans", payload)).data;

export const updateAdminSubscriptionPlan = async (id: string, payload: Partial<SubscriptionPlan>) =>
  (await api.put<{ success: boolean; plan: SubscriptionPlan }>(`/admin/subscription-plans/${encodeURIComponent(id)}`, payload)).data;

export const deleteAdminSubscriptionPlan = async (id: string) =>
  (await api.delete<{ success: boolean; message: string }>(`/admin/subscription-plans/${encodeURIComponent(id)}`)).data;

export const getAdminSubscriptionPayments = async (params: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) =>
  (
    await api.get<{
      success: boolean;
      payments: SubscriptionPaymentRecord[];
      total: number;
      page: number;
      pages: number;
    }>("/admin/subscription-payments", { params })
  ).data;

export const getAdminSubscriptionSettings = async () =>
  (await api.get<{ success: boolean; settings: SubscriptionSettingsData }>("/admin/subscription-settings")).data;

export const updateAdminSubscriptionSettings = async (payload: Partial<SubscriptionSettingsData>) =>
  (await api.put<{ success: boolean; settings: SubscriptionSettingsData }>("/admin/subscription-settings", payload)).data;

export const getAdminEmailLogs = async (params: { status?: string; eventType?: string; page?: number; limit?: number }) =>
  (
    await api.get<{
      success: boolean;
      logs: EmailLogRecord[];
      total: number;
      page: number;
      pages: number;
    }>("/admin/membership-email-logs", { params })
  ).data;

export const sendAdminTestEmail = async (recipientEmail: string, language: "ta" | "en") =>
  (await api.post<{ success: boolean; status: string; message: string }>("/admin/membership-email-test", { recipientEmail, language })).data;

export const runAdminExpiryJob = async () =>
  (await api.post<{ success: boolean; expiredCount: number; remindersSent: number }>("/admin/membership-run-expiry")).data;
