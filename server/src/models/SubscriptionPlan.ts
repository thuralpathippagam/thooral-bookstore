import mongoose, { Document, Schema } from "mongoose";

export type DurationUnit = "days" | "months" | "years";
export type DiscountType = "percentage" | "fixed";
export type DiscountScope = "all_books" | "selected_books" | "selected_categories";

export interface ISubscriptionPlan extends Document {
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
  eligibleBookIds: mongoose.Types.ObjectId[];
  eligibleCategoryIds: mongoose.Types.ObjectId[];
  benefits: string[];
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    price: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    durationValue: { type: Number, required: true, min: 1 },
    durationUnit: { type: String, enum: ["days", "months", "years"], default: "months" },
    discountType: { type: String, enum: ["percentage", "fixed"], default: "percentage" },
    discountValue: { type: Number, required: true, min: 0 },
    maxDiscountAmount: { type: Number, min: 0 },
    discountScope: { type: String, enum: ["all_books", "selected_books", "selected_categories"], default: "all_books" },
    eligibleBookIds: [{ type: Schema.Types.ObjectId, ref: "Book" }],
    eligibleCategoryIds: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    benefits: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

const SubscriptionPlan = mongoose.model<ISubscriptionPlan>("SubscriptionPlan", subscriptionPlanSchema);
export default SubscriptionPlan;
