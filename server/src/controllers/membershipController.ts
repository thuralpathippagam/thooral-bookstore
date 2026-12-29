import crypto from "crypto";
import { Request, Response } from "express";
import mongoose from "mongoose";
import razorpay from "../config/razorpay";
import {
  finalizeBookOrderPayment,
  markBookOrderPaymentFailed,
  markBookOrderPaymentRefunded,
} from "./orderController";
import { AuthRequest } from "../middleware/protect";
import Cart from "../models/Cart";
import Membership from "../models/Membership";
import SubscriptionPayment from "../models/SubscriptionPayment";
import SubscriptionPlan from "../models/SubscriptionPlan";
import SubscriptionSettings from "../models/SubscriptionSettings";
import { defaultFormat, formatPrice } from "../utils/bookPricing";
import { sendMembershipEmail } from "../services/membershipEmailService";
import {
  activateMembershipFromPayment,
  calculateMembershipDiscount,
  ensureDefaultMembershipSetup,
  getActiveMembershipForUser,
  markMembershipPaymentFailed,
  syncExpiredMemberships,
} from "../services/membershipService";

export const getPublicMembershipPlans = async (_req: Request, res: Response): Promise<void> => {
  try {
    await ensureDefaultMembershipSetup();
    const [settings, plans] = await Promise.all([
      SubscriptionSettings.findOne({ key: "default" })
        .select("membershipEnabled membershipTitle membershipDescription defaultCurrency membershipTerms allowCouponStacking")
        .lean(),
      SubscriptionPlan.find({ isActive: true }).sort({ displayOrder: 1, price: 1 }).lean(),
    ]);

    res.status(200).json({
      success: true,
      settings,
      plans,
    });
  } catch (error) {
    console.error("Get Public Membership Plans Error:", error);
    res.status(500).json({ success: false, message: "Failed to load membership plans" });
  }
};

export const getMyMembership = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    await ensureDefaultMembershipSetup();
    const activeMembership = await getActiveMembershipForUser(req.user.id);
    const latestMembership =
      activeMembership ||
      (await Membership.findOne({
        userId: req.user.id,
        status: { $in: ["expired", "cancelled"] },
      })
        .sort({ endDate: -1, updatedAt: -1 })
        .lean());

    const settings = await SubscriptionSettings.findOne({ key: "default" })
      .select("membershipEnabled membershipTitle membershipDescription defaultCurrency membershipTerms allowCouponStacking")
      .lean();

    res.status(200).json({
      success: true,
      accountType: activeMembership ? "subscriber" : "general",
      activeMembership,
      latestMembership,
      settings,
    });
  } catch (error) {
    console.error("Get My Membership Error:", error);
    res.status(500).json({ success: false, message: "Failed to load membership status" });
  }
};

export const getMyMembershipHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    await syncExpiredMemberships(req.user.id);
    const [memberships, payments] = await Promise.all([
      Membership.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean(),
      SubscriptionPayment.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean(),
    ]);

    res.status(200).json({
      success: true,
      memberships,
      payments,
    });
  } catch (error) {
    console.error("Get My Membership History Error:", error);
    res.status(500).json({ success: false, message: "Failed to load membership history" });
  }
};

export const previewCartMembershipDiscount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const cart = await Cart.findOne({ user: req.user.id }).populate("cartItems.book");
    if (!cart || cart.cartItems.length === 0) {
      res.status(200).json({
        success: true,
        eligible: false,
        membershipDiscount: 0,
        eligibleSubtotal: 0,
        allowCouponStacking: false,
      });
      return;
    }

    const items = cart.cartItems
      .filter((item) => Boolean(item.book))
      .map((item) => {
        const book = item.book as any;
        const format = item.selectedFormat ?? defaultFormat(book);
        const unitPrice = formatPrice(book, format);
        return {
          bookId: String(book._id),
          categoryId: book.category ? String(book.category) : undefined,
          lineTotal: unitPrice * item.quantity,
        };
      });

    const discountInfo = await calculateMembershipDiscount({
      userId: req.user.id,
      items,
    });

    res.status(200).json({
      success: true,
      ...discountInfo,
    });
  } catch (error) {
    console.error("Preview Membership Discount Error:", error);
    res.status(500).json({ success: false, message: "Failed to calculate membership discount" });
  }
};

export const createMembershipCheckout = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const { planId } = req.body;
    if (!planId || !mongoose.Types.ObjectId.isValid(planId)) {
      res.status(400).json({ success: false, message: "Valid subscription plan ID is required" });
      return;
    }

    const settings = await SubscriptionSettings.findOne({ key: "default" }).lean();
    if (settings && settings.membershipEnabled === false) {
      res.status(403).json({ success: false, message: "Membership subscriptions are currently disabled" });
      return;
    }

    const plan = await SubscriptionPlan.findOne({ _id: planId, isActive: true });
    if (!plan) {
      res.status(404).json({ success: false, message: "Subscription plan not found or inactive" });
      return;
    }

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      res.status(503).json({ success: false, message: "Payment gateway is not configured" });
      return;
    }

    await syncExpiredMemberships(req.user.id);
    const priorMembershipCount = await Membership.countDocuments({
      userId: req.user.id,
      status: { $in: ["active", "expired"] },
    });

    const membership = await Membership.create({
      userId: req.user.id,
      subscriptionPlanId: plan._id,
      planSnapshot: {
        name: plan.name,
        slug: plan.slug,
        description: plan.description,
        price: plan.price,
        currency: plan.currency || "INR",
        durationValue: plan.durationValue,
        durationUnit: plan.durationUnit,
        discountType: plan.discountType,
        discountValue: plan.discountValue,
        maxDiscountAmount: plan.maxDiscountAmount,
        discountScope: plan.discountScope,
        eligibleBookIds: plan.eligibleBookIds,
        eligibleCategoryIds: plan.eligibleCategoryIds,
        benefits: plan.benefits,
      },
      status: "pending",
      isRenewal: priorMembershipCount > 0,
    });

    let razorpayOrder: { id: string; amount: number | string; currency: string };
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(plan.price * 100),
        currency: plan.currency || "INR",
        receipt: `mem_${membership._id.toString().slice(-18)}`,
        notes: {
          type: "membership",
          membershipId: membership._id.toString(),
          userId: req.user.id,
          planId: plan._id.toString(),
        },
      });
    } catch (gatewayError) {
      await Membership.findByIdAndDelete(membership._id);
      throw gatewayError;
    }

    const payment = await SubscriptionPayment.create({
      userId: req.user.id,
      membershipId: membership._id,
      razorpayOrderId: razorpayOrder.id,
      amount: plan.price,
      currency: plan.currency || "INR",
      paymentStatus: "pending",
      paymentMethod: "razorpay",
    });

    membership.paymentId = payment._id;
    await membership.save();

    void sendMembershipEmail({
      eventType: "purchaseInitiated",
      userId: req.user.id,
      membershipId: membership._id.toString(),
      recipientEmail: req.user.email,
      customerName: req.user.name,
      planName: plan.name,
      amount: plan.price,
      currency: plan.currency || "INR",
      transactionRef: razorpayOrder.id,
      idempotencyKey: `purchaseInitiated:${payment._id}`,
    });

    res.status(201).json({
      success: true,
      membershipId: membership._id,
      plan: {
        _id: plan._id,
        name: plan.name,
        price: plan.price,
        currency: plan.currency || "INR",
      },
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error("Create Membership Checkout Error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to initiate membership checkout",
    });
  }
};

export const verifyMembershipPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Not authenticated" });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ success: false, message: "Payment verification details are required" });
      return;
    }

    const payment = await SubscriptionPayment.findOne({
      razorpayOrderId: razorpay_order_id,
      userId: req.user.id,
    });

    if (!payment) {
      res.status(404).json({ success: false, message: "Membership payment order not found" });
      return;
    }

    if (!process.env.RAZORPAY_KEY_SECRET) {
      res.status(503).json({ success: false, message: "Payment gateway secret is not configured" });
      return;
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(generatedSignature, "hex");
    const receivedBuf = Buffer.from(String(razorpay_signature), "hex");
    const signatureValid =
      expectedBuf.length === receivedBuf.length && crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!signatureValid) {
      await markMembershipPaymentFailed({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        reason: "Invalid Razorpay signature",
      });
      res.status(400).json({ success: false, message: "Payment signature verification failed" });
      return;
    }

    // Verify with Razorpay API when available to confirm captured/authorized status
    let paymentMethod = "razorpay";
    try {
      const rpPayment = await razorpay.payments.fetch(razorpay_payment_id);
      if (rpPayment) {
        if (rpPayment.order_id && rpPayment.order_id !== razorpay_order_id) {
          res.status(400).json({ success: false, message: "Payment order mismatch" });
          return;
        }
        if (rpPayment.status === "failed") {
          await markMembershipPaymentFailed({
            razorpayOrderId: razorpay_order_id,
            razorpayPaymentId: razorpay_payment_id,
            reason: rpPayment.error_description || "Payment failed at gateway",
          });
          res.status(400).json({ success: false, message: "Payment was not successful" });
          return;
        }
        if (rpPayment.method) paymentMethod = rpPayment.method;
      }
    } catch (fetchErr) {
      // Allow signature-verified activation if upstream fetch is unavailable in test environments
      console.warn("Razorpay payment fetch check skipped/warn:", fetchErr instanceof Error ? fetchErr.message : fetchErr);
    }

    const result = await activateMembershipFromPayment({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      paymentMethod,
    });

    res.status(200).json({
      success: true,
      message: result.alreadyProcessed
        ? "Membership already activated"
        : "Membership activated successfully",
      membership: result.membership,
      payment: result.payment,
    });
  } catch (error) {
    console.error("Verify Membership Payment Error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to verify membership payment",
    });
  }
};

export const handleRazorpayWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      res.status(503).json({ success: false, message: "Razorpay webhook secret not configured" });
      return;
    }

    const signature = req.get("x-razorpay-signature");
    if (!signature) {
      res.status(400).json({ success: false, message: "Missing webhook signature" });
      return;
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === "string" ? req.body : JSON.stringify(req.body || {}));

    const expectedHex = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
    const isHexSignature = /^[a-f0-9]{64}$/i.test(signature.trim());
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const receivedBuf = isHexSignature ? Buffer.from(signature.trim(), "hex") : Buffer.alloc(0);
    const isValid =
      isHexSignature &&
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      res.status(400).json({ success: false, message: "Invalid webhook signature" });
      return;
    }

    const payload = JSON.parse(rawBody.toString("utf-8"));
    const event: string = payload?.event || "";
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    const refundEntity = payload?.payload?.refund?.entity;
    const razorpayOrderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId: string | undefined = paymentEntity?.id || refundEntity?.payment_id;
    const eventId = req.get("x-razorpay-event-id") || `${event}:${razorpayPaymentId || razorpayOrderId || "unknown"}`;

    if (event === "refund.processed") {
      const refunded = await markBookOrderPaymentRefunded({
        razorpayOrderId,
        razorpayPaymentId,
      });
      res.status(200).json({ success: true, received: true, ...(refunded ? { type: "order" } : { ignored: true }) });
      return;
    }

    if (!razorpayOrderId) {
      res.status(200).json({ success: true, ignored: true });
      return;
    }

    const subscriptionPayment = await SubscriptionPayment.findOne({ razorpayOrderId }).lean();
    if (subscriptionPayment) {
      if (event === "payment.captured" || event === "order.paid") {
        if (razorpayPaymentId) {
          await activateMembershipFromPayment({
            razorpayOrderId,
            razorpayPaymentId,
            paymentMethod: paymentEntity?.method || "razorpay",
            webhookEventId: eventId,
          });
        }
      } else if (event === "payment.failed") {
        await markMembershipPaymentFailed({
          razorpayOrderId,
          razorpayPaymentId,
          reason: paymentEntity?.error_description || "Webhook reported payment failure",
          webhookEventId: eventId,
        });
      }

      res.status(200).json({ success: true, received: true, type: "membership" });
      return;
    }

    // Handle Book Order payments (fallback if customer closes browser before /api/orders/verify-payment)
    if (event === "payment.captured" || event === "order.paid") {
      if (razorpayPaymentId) {
        const result = await finalizeBookOrderPayment({
          razorpayOrderId,
          razorpayPaymentId,
        });
        if (result.status === "not_found") {
          res.status(200).json({ success: true, ignored: true });
          return;
        }
        res.status(200).json({ success: true, received: true, type: "order", status: result.status });
        return;
      }
    } else if (event === "payment.failed") {
      const marked = await markBookOrderPaymentFailed({
        razorpayOrderId,
        razorpayPaymentId,
      });
      res.status(200).json({ success: true, received: true, ...(marked ? { type: "order" } : { ignored: true }) });
      return;
    }

    res.status(200).json({ success: true, ignored: true });
  } catch (error) {
    console.error("Razorpay Webhook Error:", error);
    res.status(500).json({ success: false, message: "Webhook processing failed" });
  }
};
