import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import EmailLog from "../models/EmailLog";
import SubscriptionSettings, { type IEmailNotificationEvents } from "../models/SubscriptionSettings";
import { dispatchEmail } from "./emailService";

export type MembershipEmailEvent = keyof IEmailNotificationEvents;

export interface MembershipEmailPayload {
  eventType: MembershipEmailEvent;
  userId?: string;
  membershipId?: string;
  recipientEmail: string;
  customerName: string;
  planName: string;
  amount?: number;
  currency?: string;
  transactionRef?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  daysRemaining?: number;
  cancelReason?: string;
  language?: "ta" | "en";
  idempotencyKey?: string;
  actionPath?: string;
}

const createTransporter = () => {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER || process.env.EMAIL_USER,
        pass: process.env.SMTP_PASS || process.env.EMAIL_PASS,
      },
    });
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const hasEmailCredentials = () =>
  Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      ((process.env.SMTP_USER || process.env.EMAIL_USER) && (process.env.SMTP_PASS || process.env.EMAIL_PASS))
  );

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[ch] || ch));

const formatMoney = (amount = 0, currency = "INR"): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);

const formatDate = (value?: Date | string, lang: "ta" | "en" = "ta"): string => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const buildContent = (
  payload: MembershipEmailPayload,
  lang: "ta" | "en",
  frontendUrl: string,
  supportEmail: string
): { subject: string; heading: string; intro: string; ctaLabel: string; ctaUrl: string } => {
  const actionUrl = `${frontendUrl}${payload.actionPath || "/membership"}`;
  const days = payload.daysRemaining ?? 0;

  if (lang === "en") {
    switch (payload.eventType) {
      case "purchaseInitiated":
        return {
          subject: `Thooral Pathippagam — Membership Purchase Initiated (${payload.planName})`,
          heading: "Membership Purchase Initiated",
          intro: `Your payment for the <strong>${escapeHtml(payload.planName)}</strong> plan has been initiated and is awaiting confirmation.`,
          ctaLabel: "Check Membership Status",
          ctaUrl: actionUrl,
        };
      case "paymentSuccess":
        return {
          subject: `Payment Successful — ${payload.planName} | Thooral Pathippagam`,
          heading: "Payment Confirmed",
          intro: `We have received your payment for <strong>${escapeHtml(payload.planName)}</strong>. Thank you for supporting Tamil literature.`,
          ctaLabel: "View Membership",
          ctaUrl: actionUrl,
        };
      case "paymentFailed":
        return {
          subject: `Payment Failed — ${payload.planName} | Thooral Pathippagam`,
          heading: "Membership Payment Unsuccessful",
          intro: `Your payment attempt for <strong>${escapeHtml(payload.planName)}</strong> could not be completed. No membership changes were applied. You may try again anytime.`,
          ctaLabel: "Retry Membership Payment",
          ctaUrl: actionUrl,
        };
      case "membershipActivated":
        return {
          subject: `Welcome to Thooral Reader Membership — ${payload.planName}`,
          heading: "Welcome, Subscription Member!",
          intro: `Your <strong>${escapeHtml(payload.planName)}</strong> membership is now active. Enjoy your exclusive member discounts and benefits across our catalogue.`,
          ctaLabel: "Explore Books",
          ctaUrl: `${frontendUrl}/books`,
        };
      case "expiringSoon":
        return {
          subject: `Reminder: Your Thooral Membership expires in ${days} day${days === 1 ? "" : "s"}`,
          heading: `Membership Expiring in ${days} Day${days === 1 ? "" : "s"}`,
          intro: `Your <strong>${escapeHtml(payload.planName)}</strong> membership will expire on <strong>${formatDate(payload.endDate, "en")}</strong>. Renew now to keep enjoying member discounts.`,
          ctaLabel: "Renew Membership",
          ctaUrl: actionUrl,
        };
      case "membershipExpired":
        return {
          subject: `Your Thooral Membership Has Expired`,
          heading: "Membership Expired",
          intro: `Your <strong>${escapeHtml(payload.planName)}</strong> membership has expired and your account has reverted to a General Account. Renew anytime to restore member benefits.`,
          ctaLabel: "Renew Now",
          ctaUrl: actionUrl,
        };
      case "membershipRenewed":
        return {
          subject: `Membership Renewed — ${payload.planName} | Thooral Pathippagam`,
          heading: "Membership Renewed Successfully",
          intro: `Your <strong>${escapeHtml(payload.planName)}</strong> membership has been renewed. Thank you for continuing with Thooral Pathippagam.`,
          ctaLabel: "View Membership Details",
          ctaUrl: `${frontendUrl}/profile`,
        };
      case "membershipCancelled":
        return {
          subject: `Membership Cancelled — Thooral Pathippagam`,
          heading: "Membership Cancelled",
          intro: `Your <strong>${escapeHtml(payload.planName)}</strong> membership has been cancelled.${payload.cancelReason ? ` Reason: ${escapeHtml(payload.cancelReason)}.` : ""} Your account now has General Account access. Contact ${escapeHtml(supportEmail)} for assistance.`,
          ctaLabel: "View Account",
          ctaUrl: `${frontendUrl}/profile`,
        };
      case "paymentReceipt":
        return {
          subject: `Payment Receipt — ${payload.planName} | Thooral Pathippagam`,
          heading: "Membership Payment Receipt",
          intro: `Here is your official payment receipt for <strong>${escapeHtml(payload.planName)}</strong>.`,
          ctaLabel: "View Payment History",
          ctaUrl: `${frontendUrl}/profile`,
        };
    }
  }

  // Tamil templates
  switch (payload.eventType) {
    case "purchaseInitiated":
      return {
        subject: `தூறல் பதிப்பகம் — சந்தா கட்டணம் தொடங்கப்பட்டது (${payload.planName})`,
        heading: "சந்தா கட்டணம் தொடங்கப்பட்டது",
        intro: `<strong>${escapeHtml(payload.planName)}</strong> திட்டத்திற்கான உங்கள் கட்டணச் செயல்முறை தொடங்கப்பட்டுள்ளது. கட்டணம் உறுதிசெய்யப்பட்டதும் உங்கள் சந்தா செயல்படுத்தப்படும்.`,
        ctaLabel: "சந்தா நிலையைப் பார்க்க",
        ctaUrl: actionUrl,
      };
    case "paymentSuccess":
      return {
        subject: `கட்டணம் வெற்றிகரமாகப் பெறப்பட்டது — ${payload.planName} | தூறல் பதிப்பகம்`,
        heading: "சந்தா கட்டணம் உறுதிசெய்யப்பட்டது",
        intro: `<strong>${escapeHtml(payload.planName)}</strong> திட்டத்திற்கான உங்கள் கட்டணம் வெற்றிகரமாகப் பெறப்பட்டது.`,
        ctaLabel: "சந்தா விவரங்களைப் பார்க்க",
        ctaUrl: actionUrl,
      };
    case "paymentFailed":
      return {
        subject: `கட்டணம் தோல்வியடைந்தது — ${payload.planName} | தூறல் பதிப்பகம்`,
        heading: "சந்தா கட்டணம் நிறைவடையவில்லை",
        intro: `<strong>${escapeHtml(payload.planName)}</strong> திட்டத்திற்கான உங்கள் கட்டண முயற்சி வெற்றியடையவில்லை. உங்கள் கணக்கின் சந்தா மாற்றப்படவில்லை. நீங்கள் மீண்டும் முயற்சிக்கலாம்.`,
        ctaLabel: "மீண்டும் முயற்சிக்க",
        ctaUrl: actionUrl,
      };
    case "membershipActivated":
      return {
        subject: `நல்வரவு சந்தா உறுப்பினர்! — ${payload.planName} | தூறல் பதிப்பகம்`,
        heading: "உங்கள் சந்தா செயல்படுத்தப்பட்டது!",
        intro: `<strong>${escapeHtml(payload.planName)}</strong> சந்தா தற்போது செயலில் உள்ளது. இனி தூறல் பதிப்பக நூல்களில் உங்கள் சிறப்பு உறுப்பினர் சலுகைகளைப் பெறலாம்.`,
        ctaLabel: "நூல்களை ஆராய்க",
        ctaUrl: `${frontendUrl}/books`,
      };
    case "expiringSoon":
      return {
        subject: `நினைவூட்டல்: உங்கள் தூறல் சந்தா ${days} நாட்களில் காலாவதியாகிறது`,
        heading: `சந்தா இன்னும் ${days} நாட்களில் முடிவடைகிறது`,
        intro: `உங்கள் <strong>${escapeHtml(payload.planName)}</strong> சந்தா <strong>${formatDate(payload.endDate, "ta")}</strong> அன்று காலாவதியாகிறது. உறுப்பினர் தள்ளுபடிகளைத் தொடர்ந்து பெற உடனே புதுப்பிக்கவும்.`,
        ctaLabel: "சந்தாவைப் புதுப்பிக்க",
        ctaUrl: actionUrl,
      };
    case "membershipExpired":
      return {
        subject: `உங்கள் தூறல் பதிப்பகம் சந்தா காலாவதியாகிவிட்டது`,
        heading: "சந்தா காலாவதியானது",
        intro: `உங்கள் <strong>${escapeHtml(payload.planName)}</strong> சந்தா காலாவதியாகிவிட்டதால் உங்கள் கணக்கு பொதுக் கணக்காக மாற்றப்பட்டுள்ளது. எப்போது வேண்டுமானாலும் மீண்டும் புதுப்பிக்கலாம்.`,
        ctaLabel: "இப்போது புதுப்பிக்க",
        ctaUrl: actionUrl,
      };
    case "membershipRenewed":
      return {
        subject: `சந்தா வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது — ${payload.planName} | தூறல் பதிப்பகம்`,
        heading: "உங்கள் சந்தா புதுப்பிக்கப்பட்டது!",
        intro: `உங்கள் <strong>${escapeHtml(payload.planName)}</strong> சந்தா வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது. தூறல் பதிப்பகத்துடன் தொடர்ந்து பயணிப்பதற்கு நன்றி.`,
        ctaLabel: "எனது சுயவிவரத்தைப் பார்க்க",
        ctaUrl: `${frontendUrl}/profile`,
      };
    case "membershipCancelled":
      return {
        subject: `சந்தா ரத்து செய்யப்பட்டது — தூறல் பதிப்பகம்`,
        heading: "சந்தா ரத்து செய்யப்பட்டது",
        intro: `உங்கள் <strong>${escapeHtml(payload.planName)}</strong> சந்தா ரத்து செய்யப்பட்டது.${payload.cancelReason ? ` காரணம்: ${escapeHtml(payload.cancelReason)}.` : ""} உதவிக்கு ${escapeHtml(supportEmail)} என்ற முகவரியைத் தொடர்புகொள்ளவும்.`,
        ctaLabel: "கணக்கைப் பார்க்க",
        ctaUrl: `${frontendUrl}/profile`,
      };
    case "paymentReceipt":
      return {
        subject: `சந்தா கட்டண ரசீது — ${payload.planName} | தூறல் பதிப்பகம்`,
        heading: "சந்தா கட்டண ரசீது",
        intro: `<strong>${escapeHtml(payload.planName)}</strong> திட்டத்திற்கான உங்கள் அதிகாரப்பூர்வ கட்டண ரசீது கீழே கொடுக்கப்பட்டுள்ளது.`,
        ctaLabel: "பரிவர்த்தனை வரலாற்றைப் பார்க்க",
        ctaUrl: `${frontendUrl}/profile`,
      };
  }
};

const MEMBERSHIP_TEMPLATE_PATH = path.resolve(__dirname, "..", "templates", "emails", "membershipNotification.html");

let cachedMembershipTemplate: string | null = null;

const readMembershipTemplate = (): string => {
  if (cachedMembershipTemplate) return cachedMembershipTemplate;
  cachedMembershipTemplate = fs.readFileSync(MEMBERSHIP_TEMPLATE_PATH, "utf-8");
  return cachedMembershipTemplate;
};

const renderMembershipEmailHtml = (
  payload: MembershipEmailPayload,
  lang: "ta" | "en",
  frontendUrl: string,
  supportEmail: string
): { subject: string; html: string } => {
  const copy = buildContent(payload, lang, frontendUrl, supportEmail);
  const logoUrl = process.env.EMAIL_LOGO_URL?.trim() || `${frontendUrl}/thooral-logo.jpeg`;
  const labels =
    lang === "ta"
      ? {
          brandSubtitle: "வாசகர் சந்தா சேவை (Reader Membership)",
          greeting: `வணக்கம் ${escapeHtml(payload.customerName)},`,
          plan: "சந்தா திட்டம்",
          amount: "செலுத்திய தொகை",
          reference: "பரிவர்த்தனை எண்",
          startDate: "தொடங்கும் தேதி",
          expiryDate: "காலாவதி தேதி",
          support: "உதவி மற்றும் தொடர்புக்கு",
          footer: "சிந்தனை தூறலாய் வீசட்டும் தமிழ் எங்கும் பரவட்டும்",
        }
      : {
          brandSubtitle: "Reader Membership Service",
          greeting: `Hello ${escapeHtml(payload.customerName)},`,
          plan: "Membership Plan",
          amount: "Amount",
          reference: "Transaction Reference",
          startDate: "Start Date",
          expiryDate: "Expiry Date",
          support: "Customer Support",
          footer: "Thooral Pathipagam — Tamil Publishing House & Bookstore",
        };

  const rows = [
    [labels.plan, escapeHtml(payload.planName)],
    ...(payload.amount !== undefined ? [[labels.amount, escapeHtml(formatMoney(payload.amount, payload.currency || "INR"))]] : []),
    ...(payload.transactionRef ? [[labels.reference, escapeHtml(payload.transactionRef)]] : []),
    ...(payload.startDate ? [[labels.startDate, escapeHtml(formatDate(payload.startDate, lang))]] : []),
    ...(payload.endDate ? [[labels.expiryDate, escapeHtml(formatDate(payload.endDate, lang))]] : []),
  ];

  const detailRows = rows
    .map(
      ([label, val]) =>
        `<tr><td style="padding:11px 14px;border-bottom:1px solid #e8e2d8;color:#475569;font-size:14px">${label}</td><td style="padding:11px 14px;border-bottom:1px solid #e8e2d8;color:#172554;font-weight:700;font-size:14px;text-align:right">${val}</td></tr>`
    )
    .join("");

  const template = readMembershipTemplate();
  const replacements: Record<string, string> = {
    lang,
    subject: escapeHtml(copy.subject),
    logoUrl: escapeHtml(logoUrl),
    brandSubtitle: labels.brandSubtitle,
    heading: copy.heading,
    greeting: labels.greeting,
    intro: copy.intro,
    detailRows,
    ctaUrl: escapeHtml(copy.ctaUrl),
    ctaLabel: copy.ctaLabel,
    supportLabel: labels.support,
    supportEmail: escapeHtml(supportEmail),
    footerTagline: labels.footer,
  };

  let html = template;
  for (const [key, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(`{{\\s*${key}\\s*}}`, "g"), value);
  }

  return { subject: copy.subject, html };
};

export const sendMembershipEmail = async (payload: MembershipEmailPayload): Promise<{ status: "sent" | "failed" | "skipped"; error?: string }> => {
  const email = payload.recipientEmail?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "skipped", error: "Invalid recipient email" };
  }

  if (payload.idempotencyKey) {
    const existing = await EmailLog.findOne({ idempotencyKey: payload.idempotencyKey, status: "sent" }).lean();
    if (existing) {
      return { status: "skipped" };
    }
  }

  const settings = await SubscriptionSettings.findOne({ key: "default" }).lean();
  const enabledEvents = settings?.emailSettings?.enabledEvents;
  if (enabledEvents && enabledEvents[payload.eventType] === false) {
    await EmailLog.create({
      userId: payload.userId,
      membershipId: payload.membershipId,
      recipientEmail: email,
      eventType: payload.eventType,
      language: payload.language || settings?.emailSettings?.defaultLanguage || "ta",
      subject: `[Disabled] ${payload.eventType}`,
      status: "skipped",
      errorMessage: "Notification disabled in admin settings",
    });
    return { status: "skipped" };
  }

  const lang: "ta" | "en" = payload.language || settings?.emailSettings?.defaultLanguage || "ta";
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
  const senderEmail = settings?.emailSettings?.senderEmail?.trim() || process.env.EMAIL_USER || "noreply@thooralpathipagam.com";
  const senderName = settings?.emailSettings?.senderName?.trim() || "தூறல் பதிப்பகம்";
  const supportEmail = process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL || senderEmail;

  const { subject: defaultSubject, html } = renderMembershipEmailHtml(payload, lang, frontendUrl, supportEmail);
  const customSubjectMap = settings?.emailSettings?.customSubjects as unknown as Map<string, string> | Record<string, string> | undefined;
  const customSubject =
    customSubjectMap instanceof Map
      ? customSubjectMap.get(payload.eventType)
      : customSubjectMap?.[payload.eventType];
  const subject = customSubject?.trim() || defaultSubject;

  if (!hasEmailCredentials()) {
    await EmailLog.create({
      userId: payload.userId,
      membershipId: payload.membershipId,
      recipientEmail: email,
      eventType: payload.eventType,
      language: lang,
      subject,
      status: "skipped",
      errorMessage: "SMTP credentials not configured",
    });
    return { status: "skipped", error: "SMTP credentials not configured" };
  }

  const useResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const transporter = useResend ? null : createTransporter();
  let lastError = "";
  let attempts = 0;

  for (let attempt = 1; attempt <= 3; attempt++) {
    attempts = attempt;
    try {
      if (useResend) {
        await dispatchEmail({
          senderName,
          senderEmail,
          to: email,
          replyTo: supportEmail,
          subject,
          html,
        });
      } else {
        await transporter!.sendMail({
          from: `"${senderName}" <${senderEmail}>`,
          to: email,
          subject,
          html,
        });
      }

      try {
        await EmailLog.create({
          userId: payload.userId,
          membershipId: payload.membershipId,
          recipientEmail: email,
          eventType: payload.eventType,
          language: lang,
          subject,
          status: "sent",
          idempotencyKey: payload.idempotencyKey,
          attempts,
          sentAt: new Date(),
        });
      } catch (logErr: any) {
        if (logErr?.code !== 11000) console.error("EmailLog create error:", logErr);
      }

      return { status: "sent" };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      }
    }
  }

  await EmailLog.create({
    userId: payload.userId,
    membershipId: payload.membershipId,
    recipientEmail: email,
    eventType: payload.eventType,
    language: lang,
    subject,
    status: "failed",
    attempts,
    errorMessage: lastError,
  });

  return { status: "failed", error: lastError };
};

export const sendTestMembershipEmail = async (
  recipientEmail: string,
  language: "ta" | "en" = "ta"
): Promise<{ status: "sent" | "failed" | "skipped"; error?: string }> => {
  return sendMembershipEmail({
    eventType: "membershipActivated",
    recipientEmail,
    customerName: language === "ta" ? "சோதனை வாசகர்" : "Test Reader",
    planName: language === "ta" ? "ஆண்டுச் சந்தா (சோதனை)" : "Annual Membership (Test)",
    amount: 999,
    currency: "INR",
    transactionRef: `TEST-${Date.now().toString().slice(-6)}`,
    startDate: new Date(),
    endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    language,
  });
};
