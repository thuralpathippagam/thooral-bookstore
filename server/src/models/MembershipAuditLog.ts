import mongoose, { Document, Schema } from "mongoose";

export interface IMembershipAuditLog extends Document {
  adminId: mongoose.Types.ObjectId;
  targetUserId?: mongoose.Types.ObjectId;
  membershipId?: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  action: string;
  details?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const membershipAuditLogSchema = new Schema<IMembershipAuditLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: "Membership", index: true },
    planId: { type: Schema.Types.ObjectId, ref: "SubscriptionPlan", index: true },
    action: { type: String, required: true, trim: true, index: true },
    details: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

const MembershipAuditLog = mongoose.model<IMembershipAuditLog>(
  "MembershipAuditLog",
  membershipAuditLogSchema
);
export default MembershipAuditLog;
