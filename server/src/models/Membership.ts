import mongoose, { Document, Schema } from "mongoose";
import type { DiscountScope, DiscountType, DurationUnit } from "./SubscriptionPlan";

export type MembershipStatus = "pending" | "active" | "expired" | "cancelled" | "failed";

export interface IPlanSnapshot {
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
  eligibleBookIds: mongoose.Types.ObjectId[];
  eligibleCategoryIds: mongoose.Types.ObjectId[];
  benefits: string[];
}

export interface IMembership extends Document {
  userId: mongoose.Types.ObjectId;
  subscriptionPlanId: mongoose.Types.ObjectId;
  planSnapshot: IPlanSnapshot;
  startDate?: Date;
  endDate?: Date;
  status: MembershipStatus;
  paymentId?: mongoose.Types.ObjectId;
  isRenewal: boolean;
  cancelledAt?: Date;
  cancelReason?: string;
  cancelledBy?: mongoose.Types.ObjectId;
  reminderDaysSent: number[];
  expiredNotificationSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const planSnapshotSchema = new Schema<IPlanSnapshot>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    durationValue: { type: Number, required: true },
    durationUnit: { type: String, enum: ["days", "months", "years"], required: true },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true },
    maxDiscountAmount: { type: Number },
    discountScope: { type: String, enum: ["all_books", "selected_books", "selected_categories"], default: "all_books" },
    eligibleBookIds: [{ type: Schema.Types.ObjectId, ref: "Book" }],
    eligibleCategoryIds: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    benefits: { type: [String], default: [] },
  },
  { _id: false }
);

const membershipSchema = new Schema<IMembership>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subscriptionPlanId: { type: Schema.Types.ObjectId, ref: "SubscriptionPlan", required: true, index: true },
    planSnapshot: { type: planSnapshotSchema, required: true },
    startDate: { type: Date },
    endDate: { type: Date, index: true },
    status: {
      type: String,
      enum: ["pending", "active", "expired", "cancelled", "failed"],
      default: "pending",
      index: true,
    },
    paymentId: { type: Schema.Types.ObjectId, ref: "SubscriptionPayment" },
    isRenewal: { type: Boolean, default: false },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true, maxlength: 500 },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
    reminderDaysSent: { type: [Number], default: [] },
    expiredNotificationSentAt: { type: Date },
  },
  { timestamps: true }
);

membershipSchema.index({ userId: 1, status: 1, endDate: -1 });
membershipSchema.index({ status: 1, endDate: 1 });

const Membership = mongoose.model<IMembership>("Membership", membershipSchema);
export default Membership;
