import mongoose, { Document, Schema } from "mongoose";

export interface IBookNotifyRequest extends Document {
  bookId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  email: string;
  format: "physical" | "ebook" | "any";
  status: "pending" | "notified";
  notifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const bookNotifyRequestSchema = new Schema<IBookNotifyRequest>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    format: {
      type: String,
      enum: ["physical", "ebook", "any"],
      default: "any",
    },
    status: {
      type: String,
      enum: ["pending", "notified"],
      default: "pending",
    },
    notifiedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

bookNotifyRequestSchema.index({ bookId: 1, email: 1 }, { unique: true });
bookNotifyRequestSchema.index({ bookId: 1, status: 1 });

export default mongoose.model<IBookNotifyRequest>("BookNotifyRequest", bookNotifyRequestSchema);
