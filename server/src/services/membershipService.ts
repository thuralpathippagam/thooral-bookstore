import mongoose from "mongoose";
import Membership, { type IMembership } from "../models/Membership";
import SubscriptionPayment, { type ISubscriptionPayment } from "../models/SubscriptionPayment";
import SubscriptionPlan, { type DurationUnit } from "../models/SubscriptionPlan";
import SubscriptionSettings from "../models/SubscriptionSettings";
import User from "../models/User";
import { sendMembershipEmail } from "./membershipEmailService";

export const ensureDefaultMembershipSetup = async (): Promise<void> => {
  await SubscriptionSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default" } },
    { upsert: true, returnDocument: "after" }
  );

  const planCount = await SubscriptionPlan.countDocuments();
  if (planCount === 0) {
    await SubscriptionPlan.insertMany([
      {
        name: "மாதாந்திர சந்தா (Monthly Membership)",
        slug: "monthly-membership",
        description: "தூறல் பதிப்பகத்தின் அனைத்து நூல்களிலும் மாதாந்திர சிறப்புத் தள்ளுபடி மற்றும் வாசகர் சலுகைகள்.",
        price: 149,
        currency: "INR",
        durationValue: 1,
        durationUnit: "months",
        discountType: "percentage",
        discountValue: 10,
        discountScope: "all_books",
        benefits: [
          "அனைத்து நூல்களுக்கும் 10% சிறப்பு உறுப்பினர் தள்ளுபடி",
          "புதிய வெளியீடுகள் பற்றிய முன்னுரிமைத் தகவல்",
          "உறுப்பினர் ஆர்டர் மற்றும் சந்தா வரலாறு கண்காணிப்பு",
        ],
        isActive: true,
        displayOrder: 1,
      },
      {
        name: "ஆண்டுச் சந்தா (Annual Membership)",
        slug: "annual-membership",
        description: "ஒரு முழு ஆண்டிற்கு அதிகபட்ச தள்ளுபடியுடன் தமிழ் இலக்கிய நூல்களை வாங்கும் சிறந்த திட்டம்.",
        price: 1299,
        currency: "INR",
        durationValue: 12,
        durationUnit: "months",
        discountType: "percentage",
        discountValue: 18,
        discountScope: "all_books",
        benefits: [
          "அனைத்து நூல்களுக்கும் 18% சிறப்பு உறுப்பினர் தள்ளுபடி",
          "மாதாந்திரத் திட்டத்தை விட 27% கூடுதல் சேமிப்பு",
          "புதிய வெளியீடுகள் மற்றும் சிறப்புப் பதிப்புகளுக்கு முன்னுரிமை",
          "பிரத்யேக வாசகர் அறிவிப்புகள் மற்றும் மின்னஞ்சல் ரசீதுகள்",
        ],
        isActive: true,
        displayOrder: 2,
      },
    ]);
  }
};

export const calculateEndDate = (
  startDate: Date,
  durationValue: number,
  durationUnit: DurationUnit
): Date => {
  const result = new Date(startDate);
  if (durationUnit === "days") {
    result.setDate(result.getDate() + durationValue);
  } else if (durationUnit === "months") {
    result.setMonth(result.getMonth() + durationValue);
  } else {
    result.setFullYear(result.getFullYear() + durationValue);
  }
  return result;
};

export const syncExpiredMemberships = async (userId?: string): Promise<number> => {
  const now = new Date();
  const filter: Record<string, unknown> = {
    status: "active",
    endDate: { $lte: now },
  };
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    filter.userId = userId;
  }

  const expiringDocs = await Membership.find(filter).select("_id userId").lean();
  if (expiringDocs.length === 0) return 0;

  const ids = expiringDocs.map((doc) => doc._id);
  await Membership.updateMany(
    { _id: { $in: ids }, status: "active" },
    { $set: { status: "expired" } }
  );

  const affectedUserIds = [...new Set(expiringDocs.map((doc) => String(doc.userId)))];
  for (const uid of affectedUserIds) {
    const stillActive = await Membership.findOne({
      userId: uid,
      status: "active",
      endDate: { $gt: now },
    })
      .sort({ endDate: -1 })
      .lean();

    if (stillActive) {
      await User.findByIdAndUpdate(uid, {
        $set: {
          subscription: {
            plan: "premium",
            startDate: stillActive.startDate,
            endDate: stillActive.endDate,
          },
        },
      });
    } else {
      await User.findByIdAndUpdate(uid, {
        $set: { subscription: { plan: "free" } },
        $unset: { "subscription.startDate": "", "subscription.endDate": "" },
      });
    }
  }

  return expiringDocs.length;
};

export const getActiveMembershipForUser = async (
  userId: string
): Promise<IMembership | null> => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return null;
  await syncExpiredMemberships(userId);
  const now = new Date();
  return Membership.findOne({
    userId,
    status: "active",
    startDate: { $lte: now },
    endDate: { $gt: now },
  }).sort({ endDate: -1 });
};

export const activateMembershipFromPayment = async (params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  paymentMethod?: string;
  webhookEventId?: string;
}): Promise<{
  alreadyProcessed: boolean;
  membership: IMembership;
  payment: ISubscriptionPayment;
}> => {
  const payment = await SubscriptionPayment.findOne({
    razorpayOrderId: params.razorpayOrderId,
  });
  if (!payment) {
    throw new Error("Subscription payment record not found");
  }

  if (
    params.webhookEventId &&
    payment.webhookEventsProcessed.includes(params.webhookEventId)
  ) {
    const existingMembership = await Membership.findById(payment.membershipId);
    if (!existingMembership) throw new Error("Membership not found");
    return { alreadyProcessed: true, membership: existingMembership, payment };
  }

  if (payment.paymentStatus === "paid") {
    if (params.webhookEventId) {
      await SubscriptionPayment.updateOne(
        { _id: payment._id },
        { $addToSet: { webhookEventsProcessed: params.webhookEventId } }
      );
    }
    const existingMembership = await Membership.findById(payment.membershipId);
    if (!existingMembership) throw new Error("Membership not found");
    return { alreadyProcessed: true, membership: existingMembership, payment };
  }

  // Atomically claim processing so concurrent verify + webhook cannot activate twice
  const claimed = await SubscriptionPayment.findOneAndUpdate(
    {
      _id: payment._id,
      paymentStatus: { $in: ["pending", "failed"] },
    },
    {
      $set: {
        paymentStatus: "processing",
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpaySignature: params.razorpaySignature } : {}),
        ...(params.paymentMethod ? { paymentMethod: params.paymentMethod } : {}),
      },
      ...(params.webhookEventId
        ? { $addToSet: { webhookEventsProcessed: params.webhookEventId } }
        : {}),
    },
    { returnDocument: "after" }
  );

  if (!claimed) {
    const latestPayment = await SubscriptionPayment.findById(payment._id);
    const latestMembership = await Membership.findById(payment.membershipId);
    if (!latestPayment || !latestMembership) throw new Error("Membership not found");
    return { alreadyProcessed: true, membership: latestMembership, payment: latestPayment };
  }

  const membership = await Membership.findById(claimed.membershipId);
  if (!membership) {
    throw new Error("Membership record not found");
  }

  const now = new Date();
  await syncExpiredMemberships(String(membership.userId));
  const currentActive = await Membership.findOne({
    userId: membership.userId,
    _id: { $ne: membership._id },
    status: "active",
    endDate: { $gt: now },
  }).sort({ endDate: -1 });

  // If user is renewing while still active, extend smoothly from their existing expiry date
  const effectiveStart =
    currentActive?.endDate && currentActive.endDate > now
      ? new Date(currentActive.endDate)
      : now;

  const endDate = calculateEndDate(
    effectiveStart,
    membership.planSnapshot.durationValue,
    membership.planSnapshot.durationUnit
  );

  if (currentActive) {
    currentActive.status = "expired";
    await currentActive.save();
  }

  membership.startDate = currentActive?.startDate || now;
  membership.endDate = endDate;
  membership.status = "active";
  membership.paymentId = claimed._id;
  await membership.save();

  claimed.paymentStatus = "paid";
  claimed.verifiedAt = now;
  await claimed.save();

  await User.findByIdAndUpdate(membership.userId, {
    $set: {
      subscription: {
        plan: "premium",
        startDate: membership.startDate,
        endDate: membership.endDate,
      },
    },
  });

  // Fire-and-forget transactional emails (never block payment confirmation)
  const user = await User.findById(membership.userId).select("name email").lean();
  if (user?.email) {
    const emailBase = {
      userId: String(membership.userId),
      membershipId: String(membership._id),
      recipientEmail: user.email,
      customerName: user.name,
      planName: membership.planSnapshot.name,
      amount: claimed.amount,
      currency: claimed.currency,
      transactionRef: claimed.razorpayPaymentId || claimed.razorpayOrderId,
      startDate: membership.startDate,
      endDate: membership.endDate,
    };

    void sendMembershipEmail({
      ...emailBase,
      eventType: "paymentSuccess",
      idempotencyKey: `paymentSuccess:${claimed._id}`,
    });
    void sendMembershipEmail({
      ...emailBase,
      eventType: membership.isRenewal ? "membershipRenewed" : "membershipActivated",
      idempotencyKey: `${membership.isRenewal ? "membershipRenewed" : "membershipActivated"}:${membership._id}`,
    });
    void sendMembershipEmail({
      ...emailBase,
      eventType: "paymentReceipt",
      idempotencyKey: `paymentReceipt:${claimed._id}`,
    });
  }

  return { alreadyProcessed: false, membership, payment: claimed };
};

export const markMembershipPaymentFailed = async (params: {
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  reason?: string;
  webhookEventId?: string;
}): Promise<void> => {
  const payment = await SubscriptionPayment.findOne({ razorpayOrderId: params.razorpayOrderId });
  if (!payment || payment.paymentStatus === "paid") return;

  if (params.webhookEventId && payment.webhookEventsProcessed.includes(params.webhookEventId)) {
    return;
  }

  payment.paymentStatus = "failed";
  if (params.razorpayPaymentId) payment.razorpayPaymentId = params.razorpayPaymentId;
  if (params.reason) payment.failureReason = params.reason;
  if (params.webhookEventId) payment.webhookEventsProcessed.push(params.webhookEventId);
  await payment.save();

  const membership = await Membership.findById(payment.membershipId);
  if (membership && membership.status === "pending") {
    membership.status = "failed";
    await membership.save();
  }

  const user = await User.findById(payment.userId).select("name email").lean();
  if (user?.email && membership) {
    void sendMembershipEmail({
      eventType: "paymentFailed",
      userId: String(payment.userId),
      membershipId: String(membership._id),
      recipientEmail: user.email,
      customerName: user.name,
      planName: membership.planSnapshot.name,
      amount: payment.amount,
      currency: payment.currency,
      transactionRef: params.razorpayPaymentId || payment.razorpayOrderId,
      idempotencyKey: `paymentFailed:${payment._id}:${params.razorpayPaymentId || "sig"}`,
    });
  }
};

export interface DiscountLineItemInput {
  bookId: string;
  categoryId?: string;
  lineTotal: number;
}

export interface MembershipDiscountResult {
  eligible: boolean;
  membershipId?: string;
  planName?: string;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  eligibleSubtotal: number;
  membershipDiscount: number;
  allowCouponStacking: boolean;
}

export const calculateMembershipDiscount = async (params: {
  userId: string;
  items: DiscountLineItemInput[];
}): Promise<MembershipDiscountResult> => {
  const settings = await SubscriptionSettings.findOne({ key: "default" }).lean();
  const allowCouponStacking = settings?.allowCouponStacking ?? false;

  if (settings && settings.membershipEnabled === false) {
    return { eligible: false, eligibleSubtotal: 0, membershipDiscount: 0, allowCouponStacking };
  }

  const activeMembership = await getActiveMembershipForUser(params.userId);
  if (!activeMembership) {
    return { eligible: false, eligibleSubtotal: 0, membershipDiscount: 0, allowCouponStacking };
  }

  const snapshot = activeMembership.planSnapshot;
  const eligibleBookSet = new Set((snapshot.eligibleBookIds || []).map((id) => String(id)));
  const eligibleCategorySet = new Set((snapshot.eligibleCategoryIds || []).map((id) => String(id)));

  let eligibleSubtotal = 0;
  for (const item of params.items) {
    const line = Math.max(0, Number(item.lineTotal) || 0);
    if (snapshot.discountScope === "all_books") {
      eligibleSubtotal += line;
    } else if (snapshot.discountScope === "selected_books" && eligibleBookSet.has(item.bookId)) {
      eligibleSubtotal += line;
    } else if (
      snapshot.discountScope === "selected_categories" &&
      item.categoryId &&
      eligibleCategorySet.has(item.categoryId)
    ) {
      eligibleSubtotal += line;
    }
  }

  if (eligibleSubtotal <= 0 || snapshot.discountValue <= 0) {
    return {
      eligible: true,
      membershipId: String(activeMembership._id),
      planName: snapshot.name,
      discountType: snapshot.discountType,
      discountValue: snapshot.discountValue,
      eligibleSubtotal: 0,
      membershipDiscount: 0,
      allowCouponStacking,
    };
  }

  let discount = 0;
  if (snapshot.discountType === "percentage") {
    discount = Math.round(((eligibleSubtotal * snapshot.discountValue) / 100) * 100) / 100;
    if (snapshot.maxDiscountAmount !== undefined && discount > snapshot.maxDiscountAmount) {
      discount = snapshot.maxDiscountAmount;
    }
  } else {
    discount = Math.min(eligibleSubtotal, snapshot.discountValue);
  }

  discount = Math.max(0, Math.min(eligibleSubtotal, discount));

  return {
    eligible: true,
    membershipId: String(activeMembership._id),
    planName: snapshot.name,
    discountType: snapshot.discountType,
    discountValue: snapshot.discountValue,
    eligibleSubtotal,
    membershipDiscount: discount,
    allowCouponStacking,
  };
};

export const processMembershipExpiryAndReminders = async (): Promise<{
  expiredCount: number;
  remindersSent: number;
}> => {
  const now = new Date();
  const settings = await SubscriptionSettings.findOne({ key: "default" }).lean();
  const reminderDays = (settings?.emailSettings?.reminderDays?.length
    ? settings.emailSettings.reminderDays
    : [7, 3, 1]
  ).sort((a, b) => b - a);

  // 1. Send expiring-soon reminders idempotently
  let remindersSent = 0;
  const activeMemberships = await Membership.find({
    status: "active",
    endDate: { $gt: now },
  });

  for (const membership of activeMemberships) {
    if (!membership.endDate) continue;
    const msLeft = membership.endDate.getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));

    for (const targetDay of reminderDays) {
      if (daysLeft <= targetDay && !membership.reminderDaysSent.includes(targetDay)) {
        const user = await User.findById(membership.userId).select("name email").lean();
        if (user?.email) {
          const result = await sendMembershipEmail({
            eventType: "expiringSoon",
            userId: String(membership.userId),
            membershipId: String(membership._id),
            recipientEmail: user.email,
            customerName: user.name,
            planName: membership.planSnapshot.name,
            startDate: membership.startDate,
            endDate: membership.endDate,
            daysRemaining: Math.max(1, daysLeft),
            idempotencyKey: `expiringSoon:${membership._id}:${targetDay}`,
          });
          if (result.status === "sent") remindersSent++;
        }
        membership.reminderDaysSent.push(targetDay);
        await membership.save();
        break; // send at most one reminder per run for this membership
      }
    }
  }

  // 2. Mark expired memberships & send expiry notification once
  const expiredCandidates = await Membership.find({
    status: "active",
    endDate: { $lte: now },
  });

  for (const membership of expiredCandidates) {
    membership.status = "expired";
    if (!membership.expiredNotificationSentAt) {
      const user = await User.findById(membership.userId).select("name email").lean();
      if (user?.email) {
        await sendMembershipEmail({
          eventType: "membershipExpired",
          userId: String(membership.userId),
          membershipId: String(membership._id),
          recipientEmail: user.email,
          customerName: user.name,
          planName: membership.planSnapshot.name,
          startDate: membership.startDate,
          endDate: membership.endDate,
          idempotencyKey: `membershipExpired:${membership._id}`,
        });
      }
      membership.expiredNotificationSentAt = now;
    }
    await membership.save();
  }

  if (expiredCandidates.length > 0) {
    const affectedUserIds = [...new Set(expiredCandidates.map((m) => String(m.userId)))];
    for (const uid of affectedUserIds) {
      const hasOtherActive = await Membership.findOne({
        userId: uid,
        status: "active",
        endDate: { $gt: now },
      }).lean();
      if (!hasOtherActive) {
        await User.findByIdAndUpdate(uid, {
          $set: { subscription: { plan: "free" } },
          $unset: { "subscription.startDate": "", "subscription.endDate": "" },
        });
      }
    }
  }

  return { expiredCount: expiredCandidates.length, remindersSent };
};
