import mongoose, { Document, Schema } from "mongoose";

export interface IOrderItem {
  book: mongoose.Types.ObjectId;
  selectedFormat?: "physical" | "ebook";
  title: string;
  quantity: number;
  price: number;
  image?: string;
}

export interface IOrder extends Document {
  policyAcceptance?: { version: string; acceptedAt: Date };
  user: mongoose.Types.ObjectId;

  items: IOrderItem[];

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

  subtotal: number;
  discount: number;
  membershipDiscount: number;
  membershipId?: mongoose.Types.ObjectId;
  discountSource?: "none" | "coupon" | "membership" | "combined";
  shippingFee: number;
  totalAmount: number;

  coupon?: mongoose.Types.ObjectId;

  paymentMethod: "razorpay";
  paymentStatus: "pending" | "processing" | "paid" | "failed" | "refunded";

  orderStatus:
    | "pending"
    | "confirmed"
    | "processing"
    | "shipped"
    | "delivered"
    | "cancelled";

  razorpayOrderId?: string;
  razorpayPaymentId?: string;

  paidAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    book: {
      type: Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },

    selectedFormat: { type: String, enum: ["physical", "ebook"] },
    title: {
      type: String,
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    image: {
      type: String,
    },
  },
  {
    _id: false,
  }
);

const orderSchema = new Schema<IOrder>(
  {
    policyAcceptance: { type: new Schema({ version: { type: String, required: true }, acceptedAt: { type: Date, required: true } }, { _id: false }), required: false },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: IOrderItem[]) => items.length > 0,
        message: "Order must contain at least one item",
      },
    },

    shippingAddress: { type: new Schema({
      fullName: {
        type: String,
        required: true,
      },

      phone: {
        type: String,
        required: true,
      },

      addressLine1: {
        type: String,
        required: true,
      },

      addressLine2: {
        type: String,
      },

      city: {
        type: String,
        required: true,
      },

      state: {
        type: String,
        required: true,
      },

      postalCode: {
        type: String,
        required: true,
      },

      country: {
        type: String,
        required: true,
      },
    }, { _id: false }), required: false },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
    },

    membershipDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },

    membershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
    },

    discountSource: {
      type: String,
      enum: ["none", "coupon", "membership", "combined"],
      default: "none",
    },


    shippingFee: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    coupon: {
      type: Schema.Types.ObjectId,
      ref: "Coupon",
    },

    paymentMethod: {
      type: String,
      enum: ["razorpay"],
      default: "razorpay",
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "processing", "paid", "failed", "refunded"],
      default: "pending",
    },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "pending",
    },

    razorpayOrderId: {
      type: String,
      index: true,
    },

    razorpayPaymentId: {
      type: String,
    },

    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, paidAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });

const Order = mongoose.model<IOrder>("Order", orderSchema);

export default Order;
