import mongoose, { Document, Schema } from "mongoose";

export type SubscriptionPaymentStatus = "pending" | "processing" | "paid" | "failed" | "refunded";

export interface ISubscriptionPayment extends Document {
  userId: mongoose.Types.ObjectId;
  membershipId: mongoose.Types.ObjectId;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amount: number;
  currency: string;
  paymentStatus: SubscriptionPaymentStatus;
  paymentMethod: string;
  failureReason?: string;
  verifiedAt?: Date;
  webhookEventsProcessed: string[];
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPaymentSchema = new Schema<ISubscriptionPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: "Membership", required: true, index: true },
    razorpayOrderId: { type: String, required: true, unique: true, trim: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true, trim: true },
    razorpaySignature: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    paymentStatus: {
      type: String,
      enum: ["pending", "processing", "paid", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    paymentMethod: { type: String, default: "razorpay", trim: true },
    failureReason: { type: String, trim: true },
    verifiedAt: { type: Date },
    webhookEventsProcessed: { type: [String], default: [] },
  },
  { timestamps: true }
);

const SubscriptionPayment = mongoose.model<ISubscriptionPayment>(
  "SubscriptionPayment",
  subscriptionPaymentSchema
);
export default SubscriptionPayment;
