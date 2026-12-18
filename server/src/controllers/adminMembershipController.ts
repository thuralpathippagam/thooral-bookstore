import { Response } from "express";
import mongoose from "mongoose";
import { AuthRequest } from "../middleware/protect";
import EmailLog from "../models/EmailLog";
import Membership from "../models/Membership";
import MembershipAuditLog from "../models/MembershipAuditLog";
import SubscriptionPayment from "../models/SubscriptionPayment";
import SubscriptionPlan from "../models/SubscriptionPlan";
import SubscriptionSettings from "../models/SubscriptionSettings";
import User from "../models/User";
import { sendMembershipEmail, sendTestMembershipEmail } from "../services/membershipEmailService";
import {
  ensureDefaultMembershipSetup,
  processMembershipExpiryAndReminders,
  syncExpiredMemberships,
} from "../services/membershipService";

const logAdminAction = async (
  adminId: string,
  action: string,
  data: {
    targetUserId?: string;
    membershipId?: string;
    planId?: string;
    details?: Record<string, unknown>;
  } = {}
) => {
  await MembershipAuditLog.create({
    adminId,
    targetUserId: data.targetUserId,
    membershipId: data.membershipId,
    planId: data.planId,
    action,
    details: data.details,
  });
};

export const getAdminMembershipDashboard = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureDefaultMembershipSetup();
    await syncExpiredMemberships();

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [
      uniqueMemberIds,
      activeMembers,
      expiredMembers,
      newSubscriptions,
      paidPayments,
      recentPayments,
      upcomingExpirations,
    ] = await Promise.all([
      Membership.distinct("userId", { status: { $in: ["active", "expired", "cancelled"] } }),
      Membership.countDocuments({ status: "active", endDate: { $gt: now } }),
      Membership.countDocuments({ status: "expired" }),
      Membership.countDocuments({
        status: { $in: ["active", "expired"] },
        createdAt: { $gte: thirtyDaysAgo },
      }),
      SubscriptionPayment.find({ paymentStatus: "paid" })
        .populate("membershipId", "planSnapshot")
        .lean(),
      SubscriptionPayment.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate("userId", "name email")
        .populate("membershipId", "planSnapshot status startDate endDate")
        .lean(),
      Membership.find({
        status: "active",
        endDate: { $gt: now, $lte: fourteenDaysAhead },
      })
        .sort({ endDate: 1 })
        .limit(10)
        .populate("userId", "name email phone")
        .lean(),
    ]);

    let monthlyRevenue = 0;
    let annualRevenue = 0;
    let totalRevenue = 0;

    for (const payment of paidPayments) {
      totalRevenue += payment.amount || 0;
      const snap = (payment.membershipId as any)?.planSnapshot;
      if (snap) {
        const isAnnual =
          snap.durationUnit === "years" ||
          (snap.durationUnit === "months" && snap.durationValue >= 12) ||
          (snap.durationUnit === "days" && snap.durationValue >= 360);
        if (isAnnual) annualRevenue += payment.amount || 0;
        else monthlyRevenue += payment.amount || 0;
      }
    }

    res.status(200).json({
      success: true,
      stats: {
        totalMembers: uniqueMemberIds.length,
        activeMembers,
        expiredMembers,
        newSubscriptions,
        monthlyRevenue,
        annualRevenue,
        totalRevenue,
      },
      recentPayments,
      upcomingExpirations,
    });
  } catch (error) {
    console.error("Admin Membership Dashboard Error:", error);
    res.status(500).json({ success: false, message: "Failed to load membership dashboard" });
  }
};

export const getAdminMemberships = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await syncExpiredMemberships();
    const { status, search = "", expiringWithinDays, page = "1", limit = "15" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));

    const filter: Record<string, unknown> = {};
    if (status && status !== "all") {
      filter.status = status;
    }

    if (expiringWithinDays) {
      const days = Math.max(1, Number(expiringWithinDays) || 7);
      const now = new Date();
      filter.status = "active";
      filter.endDate = {
        $gt: now,
        $lte: new Date(now.getTime() + days * 24 * 60 * 60 * 1000),
      };
    }

    const trimmedSearch = search.trim();
    if (trimmedSearch) {
      const regex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      })
        .select("_id")
        .lean();
      filter.$or = [
        { userId: { $in: matchingUsers.map((u) => u._id) } },
        { "planSnapshot.name": regex },
      ];
    }

    const [memberships, total] = await Promise.all([
      Membership.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate("userId", "name email phone")
        .populate("paymentId", "razorpayOrderId razorpayPaymentId amount paymentStatus verifiedAt")
        .lean(),
      Membership.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      memberships,
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (error) {
    console.error("Get Admin Memberships Error:", error);
    res.status(500).json({ success: false, message: "Failed to load memberships" });
  }
};

export const getAdminMembershipById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid membership ID" });
      return;
    }

    const membership = await Membership.findById(id)
      .populate("userId", "name email phone subscription createdAt")
      .populate("paymentId")
      .lean();

    if (!membership) {
      res.status(404).json({ success: false, message: "Membership not found" });
      return;
    }

    const [payments, auditLogs] = await Promise.all([
      SubscriptionPayment.find({ membershipId: id }).sort({ createdAt: -1 }).lean(),
      MembershipAuditLog.find({ membershipId: id })
        .sort({ createdAt: -1 })
        .populate("adminId", "name email")
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      membership,
      payments,
      auditLogs,
    });
  } catch (error) {
    console.error("Get Admin Membership Detail Error:", error);
    res.status(500).json({ success: false, message: "Failed to load membership details" });
  }
};

export const cancelAdminMembership = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    const { reason } = req.body as { reason?: string };

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid membership ID" });
      return;
    }

    const membership = await Membership.findById(id);
    if (!membership) {
      res.status(404).json({ success: false, message: "Membership not found" });
      return;
    }

    if (membership.status !== "active") {
      res.status(400).json({ success: false, message: "Only active memberships can be cancelled" });
      return;
    }

    const now = new Date();
    membership.status = "cancelled";
    membership.cancelledAt = now;
    membership.cancelReason = reason?.trim() || "Cancelled by administrator";
    membership.cancelledBy = new mongoose.Types.ObjectId(req.user!.id);
    await membership.save();

    const otherActive = await Membership.findOne({
      userId: membership.userId,
      _id: { $ne: membership._id },
      status: "active",
      endDate: { $gt: now },
    })
      .sort({ endDate: -1 })
      .lean();

    if (otherActive) {
      await User.findByIdAndUpdate(membership.userId, {
        $set: {
          subscription: {
            plan: "premium",
            startDate: otherActive.startDate,
            endDate: otherActive.endDate,
          },
        },
      });
    } else {
      await User.findByIdAndUpdate(membership.userId, {
        $set: { subscription: { plan: "free" } },
        $unset: { "subscription.startDate": "", "subscription.endDate": "" },
      });
    }

    await logAdminAction(req.user!.id, "membership_cancelled", {
      targetUserId: String(membership.userId),
      membershipId: String(membership._id),
      details: { reason: membership.cancelReason },
    });

    const user = await User.findById(membership.userId).select("name email").lean();
    if (user?.email) {
      void sendMembershipEmail({
        eventType: "membershipCancelled",
        userId: String(membership.userId),
        membershipId: String(membership._id),
        recipientEmail: user.email,
        customerName: user.name,
        planName: membership.planSnapshot.name,
        startDate: membership.startDate,
        endDate: membership.endDate,
        cancelReason: membership.cancelReason,
        idempotencyKey: `membershipCancelled:${membership._id}`,
      });
    }

    res.status(200).json({
      success: true,
      message: "Membership cancelled successfully",
      membership,
    });
  } catch (error) {
    console.error("Cancel Admin Membership Error:", error);
    res.status(500).json({ success: false, message: "Failed to cancel membership" });
  }
};

export const getAdminSubscriptionPlans = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureDefaultMembershipSetup();
    const plans = await SubscriptionPlan.find().sort({ displayOrder: 1, createdAt: 1 }).lean();
    const usageCounts = await Membership.aggregate([
      { $group: { _id: "$subscriptionPlanId", count: { $sum: 1 } } },
    ]);
    const usageMap = new Map(usageCounts.map((row) => [String(row._id), row.count as number]));

    res.status(200).json({
      success: true,
      plans: plans.map((plan) => ({
        ...plan,
        referenceCount: usageMap.get(String(plan._id)) || 0,
      })),
    });
  } catch (error) {
    console.error("Get Admin Subscription Plans Error:", error);
    res.status(500).json({ success: false, message: "Failed to load subscription plans" });
  }
};

const normalizeSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-") || `plan-${Date.now()}`;

export const createSubscriptionPlan = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      name,
      slug,
      description,
      price,
      currency,
      durationValue,
      durationUnit,
      discountType,
      discountValue,
      maxDiscountAmount,
      discountScope,
      eligibleBookIds,
      eligibleCategoryIds,
      benefits,
      isActive,
      displayOrder,
    } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ success: false, message: "Plan name is required" });
      return;
    }
    const parsedPrice = Number(price);
    const parsedDuration = Number(durationValue);
    const parsedDiscount = Number(discountValue);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      res.status(400).json({ success: false, message: "Price must be at least ₹1" });
      return;
    }
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1) {
      res.status(400).json({ success: false, message: "Duration must be a positive integer" });
      return;
    }
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || (discountType === "percentage" && parsedDiscount > 90)) {
      res.status(400).json({ success: false, message: "Enter a valid discount value (0–90% for percentage)" });
      return;
    }

    const planSlug = normalizeSlug(slug || name);
    const duplicate = await SubscriptionPlan.findOne({ slug: planSlug }).lean();
    if (duplicate) {
      res.status(409).json({ success: false, message: "A subscription plan with this slug already exists" });
      return;
    }

    const plan = await SubscriptionPlan.create({
      name: name.trim(),
      slug: planSlug,
      description: typeof description === "string" ? description.trim() : "",
      price: parsedPrice,
      currency: typeof currency === "string" && currency.trim() ? currency.trim().toUpperCase() : "INR",
      durationValue: parsedDuration,
      durationUnit: ["days", "months", "years"].includes(durationUnit) ? durationUnit : "months",
      discountType: discountType === "fixed" ? "fixed" : "percentage",
      discountValue: parsedDiscount,
      maxDiscountAmount: maxDiscountAmount !== "" && maxDiscountAmount !== undefined ? Number(maxDiscountAmount) : undefined,
      discountScope: ["all_books", "selected_books", "selected_categories"].includes(discountScope)
        ? discountScope
        : "all_books",
      eligibleBookIds: Array.isArray(eligibleBookIds) ? eligibleBookIds.filter((id) => mongoose.Types.ObjectId.isValid(id)) : [],
      eligibleCategoryIds: Array.isArray(eligibleCategoryIds)
        ? eligibleCategoryIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
        : [],
      benefits: Array.isArray(benefits)
        ? benefits.map((b) => String(b).trim()).filter(Boolean)
        : [],
      isActive: isActive !== false,
      displayOrder: Number.isFinite(Number(displayOrder)) ? Number(displayOrder) : 0,
    });

    await logAdminAction(req.user!.id, "plan_created", {
      planId: String(plan._id),
      details: { name: plan.name, price: plan.price, discountType: plan.discountType, discountValue: plan.discountValue },
    });

    res.status(201).json({ success: true, plan });
  } catch (error) {
    console.error("Create Subscription Plan Error:", error);
    res.status(500).json({ success: false, message: "Failed to create subscription plan" });
  }
};

export const updateSubscriptionPlan = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid plan ID" });
      return;
    }

    const plan = await SubscriptionPlan.findById(id);
    if (!plan) {
      res.status(404).json({ success: false, message: "Subscription plan not found" });
      return;
    }

    const body = req.body;
    if (body.name !== undefined) {
      if (!String(body.name).trim()) {
        res.status(400).json({ success: false, message: "Plan name cannot be empty" });
        return;
      }
      plan.name = String(body.name).trim();
    }
    if (body.slug !== undefined) {
      const nextSlug = normalizeSlug(String(body.slug));
      const conflict = await SubscriptionPlan.findOne({ slug: nextSlug, _id: { $ne: plan._id } }).lean();
      if (conflict) {
        res.status(409).json({ success: false, message: "Another plan already uses this slug" });
        return;
      }
      plan.slug = nextSlug;
    }
    if (body.description !== undefined) plan.description = String(body.description).trim();
    if (body.price !== undefined) {
      const parsed = Number(body.price);
      if (!Number.isFinite(parsed) || parsed < 1) {
        res.status(400).json({ success: false, message: "Price must be at least ₹1" });
        return;
      }
      plan.price = parsed;
    }
    if (body.durationValue !== undefined) {
      const parsed = Number(body.durationValue);
      if (!Number.isInteger(parsed) || parsed < 1) {
        res.status(400).json({ success: false, message: "Duration must be a positive integer" });
        return;
      }
      plan.durationValue = parsed;
    }
    if (body.durationUnit !== undefined && ["days", "months", "years"].includes(body.durationUnit)) {
      plan.durationUnit = body.durationUnit;
    }
    if (body.discountType !== undefined && ["percentage", "fixed"].includes(body.discountType)) {
      plan.discountType = body.discountType;
    }
    if (body.discountValue !== undefined) {
      const parsed = Number(body.discountValue);
      if (!Number.isFinite(parsed) || parsed < 0 || (plan.discountType === "percentage" && parsed > 90)) {
        res.status(400).json({ success: false, message: "Invalid discount value" });
        return;
      }
      plan.discountValue = parsed;
    }
    if (body.maxDiscountAmount !== undefined) {
      plan.maxDiscountAmount = body.maxDiscountAmount === "" || body.maxDiscountAmount === null ? undefined : Number(body.maxDiscountAmount);
    }
    if (body.discountScope !== undefined && ["all_books", "selected_books", "selected_categories"].includes(body.discountScope)) {
      plan.discountScope = body.discountScope;
    }
    if (Array.isArray(body.eligibleBookIds)) {
      plan.eligibleBookIds = body.eligibleBookIds.filter((bid: string) => mongoose.Types.ObjectId.isValid(bid));
    }
    if (Array.isArray(body.eligibleCategoryIds)) {
      plan.eligibleCategoryIds = body.eligibleCategoryIds.filter((cid: string) => mongoose.Types.ObjectId.isValid(cid));
    }
    if (Array.isArray(body.benefits)) {
      plan.benefits = body.benefits.map((b: unknown) => String(b).trim()).filter(Boolean);
    }
    if (body.isActive !== undefined) plan.isActive = Boolean(body.isActive);
    if (body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))) {
      plan.displayOrder = Number(body.displayOrder);
    }

    await plan.save();
    await logAdminAction(req.user!.id, "plan_updated", {
      planId: String(plan._id),
      details: { name: plan.name, price: plan.price, isActive: plan.isActive },
    });

    res.status(200).json({ success: true, plan });
  } catch (error) {
    console.error("Update Subscription Plan Error:", error);
    res.status(500).json({ success: false, message: "Failed to update subscription plan" });
  }
};

export const deleteSubscriptionPlan = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid plan ID" });
      return;
    }

    const referencedCount = await Membership.countDocuments({ subscriptionPlanId: id });
    if (referencedCount > 0) {
      res.status(409).json({
        success: false,
        message: `Cannot delete plan because ${referencedCount} membership record(s) reference it. Deactivate it instead.`,
      });
      return;
    }

    const deleted = await SubscriptionPlan.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Subscription plan not found" });
      return;
    }

    await logAdminAction(req.user!.id, "plan_deleted", {
      planId: id,
      details: { name: deleted.name },
    });

    res.status(200).json({ success: true, message: "Subscription plan deleted" });
  } catch (error) {
    console.error("Delete Subscription Plan Error:", error);
    res.status(500).json({ success: false, message: "Failed to delete subscription plan" });
  }
};

export const getAdminSubscriptionPayments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, search = "", page = "1", limit = "15" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));

    const filter: Record<string, unknown> = {};
    if (status && status !== "all") {
      filter.paymentStatus = status;
    }

    const trimmedSearch = search.trim();
    if (trimmedSearch) {
      const regex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }],
      })
        .select("_id")
        .lean();
      filter.$or = [
        { userId: { $in: matchingUsers.map((u) => u._id) } },
        { razorpayOrderId: regex },
        { razorpayPaymentId: regex },
      ];
    }

    const [payments, total] = await Promise.all([
      SubscriptionPayment.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate("userId", "name email")
        .populate("membershipId", "planSnapshot status startDate endDate")
        .lean(),
      SubscriptionPayment.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      payments,
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (error) {
    console.error("Get Admin Subscription Payments Error:", error);
    res.status(500).json({ success: false, message: "Failed to load subscription payments" });
  }
};

export const getAdminSubscriptionSettings = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureDefaultMembershipSetup();
    const settings = await SubscriptionSettings.findOne({ key: "default" }).lean();
    res.status(200).json({ success: true, settings });
  } catch (error) {
    console.error("Get Admin Subscription Settings Error:", error);
    res.status(500).json({ success: false, message: "Failed to load settings" });
  }
};

export const updateAdminSubscriptionSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureDefaultMembershipSetup();
    const settings = await SubscriptionSettings.findOne({ key: "default" });
    if (!settings) {
      res.status(404).json({ success: false, message: "Settings not found" });
      return;
    }

    const body = req.body;
    if (body.membershipEnabled !== undefined) settings.membershipEnabled = Boolean(body.membershipEnabled);
    if (body.membershipTitle !== undefined) settings.membershipTitle = String(body.membershipTitle).trim();
    if (body.membershipDescription !== undefined) settings.membershipDescription = String(body.membershipDescription).trim();
    if (body.defaultCurrency !== undefined) settings.defaultCurrency = String(body.defaultCurrency).trim().toUpperCase();
    if (body.membershipTerms !== undefined) settings.membershipTerms = String(body.membershipTerms).trim();
    if (body.allowCouponStacking !== undefined) settings.allowCouponStacking = Boolean(body.allowCouponStacking);

    if (body.emailSettings && typeof body.emailSettings === "object") {
      const es = body.emailSettings;
      if (es.senderName !== undefined) settings.emailSettings.senderName = String(es.senderName).trim();
      if (es.senderEmail !== undefined) {
        const trimmedEmail = String(es.senderEmail).trim();
        if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
          res.status(400).json({ success: false, message: "Invalid sender email address" });
          return;
        }
        settings.emailSettings.senderEmail = trimmedEmail;
      }
      if (es.defaultLanguage === "ta" || es.defaultLanguage === "en") {
        settings.emailSettings.defaultLanguage = es.defaultLanguage;
      }
      if (es.enabledEvents && typeof es.enabledEvents === "object") {
        for (const key of Object.keys(settings.emailSettings.enabledEvents) as Array<keyof typeof settings.emailSettings.enabledEvents>) {
          if (es.enabledEvents[key] !== undefined) {
            settings.emailSettings.enabledEvents[key] = Boolean(es.enabledEvents[key]);
          }
        }
      }
      if (Array.isArray(es.reminderDays)) {
        settings.emailSettings.reminderDays = es.reminderDays
          .map((d: unknown) => Number(d))
          .filter((d: number) => Number.isInteger(d) && d >= 1 && d <= 60);
      }
      if (es.customSubjects && typeof es.customSubjects === "object") {
        settings.emailSettings.customSubjects = es.customSubjects;
      }
    }

    await settings.save();
    await logAdminAction(req.user!.id, "settings_updated", {
      details: { membershipEnabled: settings.membershipEnabled, allowCouponStacking: settings.allowCouponStacking },
    });

    res.status(200).json({ success: true, settings });
  } catch (error) {
    console.error("Update Admin Subscription Settings Error:", error);
    res.status(500).json({ success: false, message: "Failed to update subscription settings" });
  }
};

export const getAdminEmailLogs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, eventType, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const filter: Record<string, unknown> = {};
    if (status && status !== "all") filter.status = status;
    if (eventType && eventType !== "all") filter.eventType = eventType;

    const [logs, total] = await Promise.all([
      EmailLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      EmailLog.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      logs,
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (error) {
    console.error("Get Admin Email Logs Error:", error);
    res.status(500).json({ success: false, message: "Failed to load email logs" });
  }
};

export const sendAdminTestEmail = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { recipientEmail, language } = req.body as { recipientEmail?: string; language?: "ta" | "en" };
    const targetEmail = (recipientEmail || req.user?.email || "").trim();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      res.status(400).json({ success: false, message: "Valid recipient email is required" });
      return;
    }

    const result = await sendTestMembershipEmail(targetEmail, language === "en" ? "en" : "ta");
    if (result.status === "failed") {
      res.status(502).json({ success: false, message: result.error || "Test email delivery failed" });
      return;
    }

    res.status(200).json({
      success: true,
      status: result.status,
      message:
        result.status === "sent"
          ? `Test email sent to ${targetEmail}`
          : result.error || "Test email logged as skipped (check SMTP credentials)",
    });
  } catch (error) {
    console.error("Send Admin Test Email Error:", error);
    res.status(500).json({ success: false, message: "Failed to send test email" });
  }
};

export const runAdminExpiryJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await processMembershipExpiryAndReminders();
    await logAdminAction(req.user!.id, "expiry_job_triggered", { details: result });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Run Admin Expiry Job Error:", error);
    res.status(500).json({ success: false, message: "Failed to run expiry & reminder check" });
  }
};
