import mongoose, { Document, Schema } from "mongoose";

export interface IEmailNotificationEvents {
  purchaseInitiated: boolean;
  paymentSuccess: boolean;
  paymentFailed: boolean;
  membershipActivated: boolean;
  expiringSoon: boolean;
  membershipExpired: boolean;
  membershipRenewed: boolean;
  membershipCancelled: boolean;
  paymentReceipt: boolean;
}

export interface ISubscriptionSettings extends Document {
  key: string;
  membershipEnabled: boolean;
  membershipTitle: string;
  membershipDescription: string;
  defaultCurrency: string;
  membershipTerms: string;
  allowCouponStacking: boolean;
  emailSettings: {
    senderName: string;
    senderEmail: string;
    defaultLanguage: "ta" | "en";
    enabledEvents: IEmailNotificationEvents;
    reminderDays: number[];
    customSubjects: Record<string, string>;
  };
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSettingsSchema = new Schema<ISubscriptionSettings>(
  {
    key: { type: String, default: "default", unique: true },
    membershipEnabled: { type: Boolean, default: true },
    membershipTitle: {
      type: String,
      default: "தூறல் வாசகர் சந்தா (Thooral Reader Membership)",
      trim: true,
    },
    membershipDescription: {
      type: String,
      default:
        "தமிழ் இலக்கியம் மற்றும் தூறல் பதிப்பக நூல்களில் சிறப்புத் தள்ளுபடிகள், புதிய வெளியீட்டு முன்னுரிமை மற்றும் வாசகர் சலுகைகளைப் பெறுங்கள்.",
      trim: true,
    },
    defaultCurrency: { type: String, default: "INR", uppercase: true, trim: true },
    membershipTerms: {
      type: String,
      default:
        "சந்தா கட்டணம் செலுத்தி உறுதிப்படுத்தப்பட்டவுடன் உடனடியாகச் செயல்படும். காலாவதி தேதிக்குப் பிறகு வாசகர் கணக்கு தானாகவே பொதுக் கணக்காக மாறும்.",
      trim: true,
    },
    allowCouponStacking: { type: Boolean, default: false },
    emailSettings: {
      senderName: { type: String, default: "தூறல் பதிப்பகம் | Thooral Pathipagam", trim: true },
      senderEmail: { type: String, default: "", trim: true },
      defaultLanguage: { type: String, enum: ["ta", "en"], default: "ta" },
      enabledEvents: {
        purchaseInitiated: { type: Boolean, default: true },
        paymentSuccess: { type: Boolean, default: true },
        paymentFailed: { type: Boolean, default: true },
        membershipActivated: { type: Boolean, default: true },
        expiringSoon: { type: Boolean, default: true },
        membershipExpired: { type: Boolean, default: true },
        membershipRenewed: { type: Boolean, default: true },
        membershipCancelled: { type: Boolean, default: true },
        paymentReceipt: { type: Boolean, default: true },
      },
      reminderDays: { type: [Number], default: [7, 3, 1] },
      customSubjects: { type: Map, of: String, default: {} },
    },
  },
  { timestamps: true }
);

const SubscriptionSettings = mongoose.model<ISubscriptionSettings>(
  "SubscriptionSettings",
  subscriptionSettingsSchema
);
export default SubscriptionSettings;
