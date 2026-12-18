import mongoose, { Document, Schema } from "mongoose";

export interface IEmailLog extends Document {
  userId?: mongoose.Types.ObjectId;
  membershipId?: mongoose.Types.ObjectId;
  recipientEmail: string;
  eventType: string;
  language: "ta" | "en";
  subject: string;
  status: "sent" | "failed" | "skipped";
  idempotencyKey?: string;
  attempts: number;
  errorMessage?: string;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const emailLogSchema = new Schema<IEmailLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: "Membership", index: true },
    recipientEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    eventType: { type: String, required: true, trim: true, index: true },
    language: { type: String, enum: ["ta", "en"], default: "ta" },
    subject: { type: String, required: true, trim: true },
    status: { type: String, enum: ["sent", "failed", "skipped"], required: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true, trim: true },
    attempts: { type: Number, default: 1, min: 1 },
    errorMessage: { type: String },
    sentAt: { type: Date },
  },
  { timestamps: true }
);

const EmailLog = mongoose.model<IEmailLog>("EmailLog", emailLogSchema);
export default EmailLog;
