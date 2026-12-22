import nodemailer from "nodemailer";
import fs from "fs/promises";
import path from "path";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const hasAnyEmailConfig = (): boolean =>
  Boolean(process.env.RESEND_API_KEY?.trim() || (process.env.EMAIL_USER && process.env.EMAIL_PASS));

export const dispatchEmail = async (options: {
  senderName?: string;
  senderEmail?: string;
  to: string | string[];
  replyTo?: string;
  subject: string;
  html: string;
}): Promise<void> => {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromName = (options.senderName?.trim() || "தூறல் பதிப்பகம்").replace(/"/g, "");

  if (resendKey) {
    const candidateEmail = process.env.EMAIL_FROM?.trim() || options.senderEmail?.trim() || "";
    const isConsumerMailbox = /@(gmail|yahoo|outlook|hotmail)\.com$/i.test(candidateEmail);
    const fromEmail = candidateEmail && !isConsumerMailbox ? candidateEmail : "noreply@thuralpathippagam.com";
    const replyTo = options.replyTo || process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
    const recipients = (Array.isArray(options.to) ? options.to : [options.to]).filter(Boolean);

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: recipients,
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: options.subject,
        html: options.html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Resend API error (${response.status}): ${errText}`);
    }
    return;
  }

  const smtpFrom = options.senderEmail?.trim() || process.env.EMAIL_USER;
  await transporter.sendMail({
    from: `"${fromName}" <${smtpFrom}>`,
    to: options.to,
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
    subject: options.subject,
    html: options.html,
  });
};

export const verifyEmailTransport = async (): Promise<void> => {
  requireEmailConfig();
  if (process.env.RESEND_API_KEY?.trim()) return;
  await transporter.verify();
};

const getAdminRecipients = (): string[] => (process.env.ADMIN_EMAIL || process.env.EMAIL_USER || "")
  .split(",")
  .map((email) => email.trim())
  .filter(Boolean);

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
}[character] || character));

const requireEmailConfig = (): void => {
  if (!hasAnyEmailConfig()) {
    throw new Error("Email configuration is incomplete: RESEND_API_KEY or EMAIL_USER and EMAIL_PASS are required");
  }
};

const readEmailTemplate = async (fileName: string): Promise<string> => {
  const candidates = [
    path.join(__dirname, "..", "templates", "emails", fileName),
    path.join(process.cwd(), "src", "templates", "emails", fileName),
    path.join(process.cwd(), "dist", "templates", "emails", fileName),
  ];

  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, "utf-8");
    } catch (error: any) {
      if (error?.code !== "ENOENT") throw error;
    }
  }

  throw new Error(`Email template not found: ${fileName}`);
};

const renderTemplate = (template: string, values: Record<string, string>): string =>
  Object.entries(values).reduce(
    (html, [key, value]) => html.replace(new RegExp(`{{${key}}}`, "g"), value),
    template
  );

const getFrontendUrl = (): string => (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const getLogoUrl = (): string => process.env.EMAIL_LOGO_URL?.trim() || `${getFrontendUrl()}/thooral-logo.jpeg`;

export const sendContactNotification = async (contact: { name: string; email: string; subject: string; message: string }): Promise<void> => {
  const recipients = getAdminRecipients();
  if (!recipients.length || !hasAnyEmailConfig()) { console.warn("Contact email notification skipped: email configuration is incomplete"); return; }
  const template = await readEmailTemplate("contactNotification.html");
  const html = renderTemplate(template, {
    name: escapeHtml(contact.name),
    email: escapeHtml(contact.email),
    subject: escapeHtml(contact.subject),
    message: escapeHtml(contact.message).replace(/\r?\n/g, "<br />"),
  });
  await dispatchEmail({
    senderName: "தூறல் பதிப்பகம்",
    to: recipients,
    replyTo: contact.email,
    subject: `புதிய தொடர்புச் செய்தி: ${contact.subject}`,
    html,
  });
};

export const sendVerificationEmail = async (
  email: string,
  name: string,
  verificationToken: string,
  verificationOtp: string
): Promise<void> => {
  requireEmailConfig();
  const template = await readEmailTemplate("verifyEmail.html");
  const verificationUrl = `${getFrontendUrl()}/verify-email/${encodeURIComponent(verificationToken)}`;

  const html = renderTemplate(template, {
    name: escapeHtml(name),
    verificationUrl,
    otp: escapeHtml(verificationOtp),
    logoUrl: getLogoUrl(),
  });

  await dispatchEmail({
    senderName: "தூறல் பதிப்பகம்",
    to: email,
    subject: "தூறல் பதிப்பகம் - மின்னஞ்சல் உறுதிப்படுத்தல்",
    html,
  });
};

export const sendPasswordResetOtp = async (email: string, name: string, otp: string): Promise<void> => {
  requireEmailConfig();
  const template = await readEmailTemplate("passwordResetOtp.html");
  const html = renderTemplate(template, {
    name: escapeHtml(name),
    otp: escapeHtml(otp),
    logoUrl: getLogoUrl(),
  });

  await dispatchEmail({
    senderName: "தூறல் பதிப்பகம்",
    to: email,
    subject: "கடவுச்சொல் மீட்டமைப்பு குறியீடு",
    html,
  });
};

export const sendPasswordResetSuccess = async (email: string, name: string): Promise<void> => {
  requireEmailConfig();
  const template = await readEmailTemplate("passwordResetSuccess.html");
  const html = renderTemplate(template, {
    name: escapeHtml(name),
    logoUrl: getLogoUrl(),
  });
  await dispatchEmail({
    senderName: "தூறல் பதிப்பகம்",
    to: email,
    subject: "உங்கள் கடவுச்சொல் மாற்றப்பட்டது",
    html,
  });
};

type OrderEmailData = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: { title: string; selectedFormat?: "physical" | "ebook"; quantity: number; price: number }[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
  shippingAddress?: { addressLine1: string; addressLine2?: string; city: string; state: string; postalCode: string; country: string };
};

const money = (value: number) => new Intl.NumberFormat("ta-IN", { style: "currency", currency: "INR" }).format(value);
const orderRows = (order: OrderEmailData) => order.items.map((item) => `<tr><td style="padding:10px;border-bottom:1px solid #dbeafe">${escapeHtml(item.title)}${item.selectedFormat ? ` (${item.selectedFormat === "ebook" ? "PDF" : "Printed"})` : ""}</td><td style="padding:10px;text-align:center;border-bottom:1px solid #dbeafe">${item.quantity}</td><td style="padding:10px;text-align:right;border-bottom:1px solid #dbeafe">${money(item.price * item.quantity)}</td></tr>`).join("");
const addressHtml = (order: OrderEmailData) => !order.shippingAddress ? "PDF order - no shipping required" : [order.shippingAddress.addressLine1, order.shippingAddress.addressLine2, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postalCode, order.shippingAddress.country].filter(Boolean).map((part) => escapeHtml(String(part))).join(", ");

const sendLegacyOrderConfirmationEmails = async (order: OrderEmailData): Promise<void> => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) { console.warn("Order emails skipped: email configuration is incomplete"); return; }
  const adminRecipients = getAdminRecipients();
  const orderNumber = escapeHtml(order.id.slice(-8).toUpperCase());
  const summary = `<table style="width:100%;border-collapse:collapse;margin:22px 0"><thead><tr style="background:#eff6ff"><th style="padding:10px;text-align:left">நூல்</th><th style="padding:10px">எண்ணிக்கை</th><th style="padding:10px;text-align:right">தொகை</th></tr></thead><tbody>${orderRows(order)}</tbody></table><p>இடைத் தொகை: <strong>${money(order.subtotal)}</strong><br />தள்ளுபடி: <strong>${money(order.discount)}</strong><br />விநியோகக் கட்டணம்: <strong>${money(order.shippingFee)}</strong></p><p style="font-size:18px">மொத்தம்: <strong>${money(order.totalAmount)}</strong></p>`;
  const shell = (body: string) => `<div style="font-family:Arial,'Noto Sans Tamil',sans-serif;max-width:680px;margin:auto;padding:30px;color:#172554;border:1px solid #dbeafe;border-radius:12px"><div style="padding-bottom:18px;border-bottom:3px solid #2563eb"><h2 style="margin:0">தூறல் பதிப்பகம்</h2></div>${body}<p style="margin-top:28px;color:#64748b">நன்றி,<br /><strong>தூறல் பதிப்பகம்</strong></p></div>`;

  await Promise.all([
    transporter.sendMail({
      from: `"தூறல் பதிப்பகம்" <${process.env.EMAIL_USER}>`, to: order.customerEmail,
      subject: `உங்கள் ஆர்டர் உறுதிசெய்யப்பட்டது - #${orderNumber}`,
      html: shell(`<h2>வணக்கம் ${escapeHtml(order.customerName)},</h2><p>உங்கள் ஆர்டர் வெற்றிகரமாக உறுதிசெய்யப்பட்டது. ஆர்டர் எண்: <strong>#${orderNumber}</strong></p>${summary}<h3>விநியோக முகவரி</h3><p>${addressHtml(order)}</p><p>உங்கள் ஆர்டர் அனுப்பப்பட்டதும் அடுத்த தகவலைத் தெரிவிப்போம்.</p>`),
    }),
    transporter.sendMail({
      from: `"தூறல் பதிப்பகம்" <${process.env.EMAIL_USER}>`, to: adminRecipients, replyTo: order.customerEmail,
      subject: `புதிய ஆர்டர் பெறப்பட்டது - #${orderNumber}`,
      html: shell(`<h2>புதிய ஆர்டர் பெறப்பட்டது</h2><p>ஆர்டர் எண்: <strong>#${orderNumber}</strong></p><p><strong>வாடிக்கையாளர்:</strong> ${escapeHtml(order.customerName)}<br /><strong>மின்னஞ்சல்:</strong> ${escapeHtml(order.customerEmail)}<br /><strong>தொலைபேசி:</strong> ${escapeHtml(order.customerPhone)}</p>${summary}<h3>விநியோக முகவரி</h3><p>${addressHtml(order)}</p><p>ஆர்டரை நிர்வாகப் பலகையில் சரிபார்த்து செயலாக்கவும்.</p>`),
    }),
  ]);
};

export const sendOrderConfirmationEmails = async (order: OrderEmailData): Promise<void> => {
  requireEmailConfig();
  const adminRecipients = getAdminRecipients();
  if (!adminRecipients.length) throw new Error("ADMIN_EMAIL or EMAIL_USER is required for order notifications");
  const [customerTemplate, adminTemplate] = await Promise.all([
    readEmailTemplate("orderConfirmation.html"),
    readEmailTemplate("newOrderAdmin.html"),
  ]);
  const values = {
    orderNumber: escapeHtml(order.id.slice(-8).toUpperCase()),
    customerName: escapeHtml(order.customerName), customerEmail: escapeHtml(order.customerEmail),
    customerPhone: escapeHtml(order.customerPhone), orderRows: orderRows(order),
    subtotal: money(order.subtotal), discount: money(order.discount),
    shippingFee: money(order.shippingFee), totalAmount: money(order.totalAmount),
    shippingAddress: addressHtml(order),
    deliveryMessage: order.shippingAddress ? "We will notify you when your order ships." : "Your PDF purchase is confirmed.",
    logoUrl: getLogoUrl(),
  };
  const results = await Promise.allSettled([
    dispatchEmail({ senderName: "Thooral Pathippagam", to: order.customerEmail, subject: `Order confirmed - #${values.orderNumber}`, html: renderTemplate(customerTemplate, values) }),
    dispatchEmail({ senderName: "Thooral Pathippagam", to: adminRecipients, replyTo: order.customerEmail, subject: `New order received - #${values.orderNumber}`, html: renderTemplate(adminTemplate, values) }),
  ]);
  const failures = results
    .map((result, index) => result.status === "rejected" ? `${index === 0 ? "customer" : "admin"}: ${String(result.reason)}` : null)
    .filter(Boolean);
  if (failures.length) throw new Error(`Order email delivery failed (${failures.join("; ")})`);
};

export const sendAdminRegistrationEmail = async (user: { name: string; email: string; phone: string }): Promise<void> => {
  requireEmailConfig();
  const recipients = getAdminRecipients();
  if (!recipients.length) return;
  const template = await readEmailTemplate("newCustomerAdmin.html");
  const html = renderTemplate(template, {
    customerName: escapeHtml(user.name), customerEmail: escapeHtml(user.email),
    customerPhone: escapeHtml(user.phone),
    registeredAt: escapeHtml(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })),
    logoUrl: getLogoUrl(),
  });
  await dispatchEmail({ senderName: "Thooral Pathippagam", to: recipients, replyTo: user.email, subject: `New customer registered - ${user.name}`, html });
};

export const sendBookLaunchNotificationEmail = async (params: {
  email: string;
  bookTitle: string;
  bookAuthor: string;
  bookPrice: string;
  bookSlug: string;
}): Promise<void> => {
  requireEmailConfig();
  const template = await readEmailTemplate("bookLaunchNotification.html");
  const supportEmail = process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL || process.env.EMAIL_USER || "support@thooralpathipagam.com";
  const bookUrl = `${getFrontendUrl()}/books/${encodeURIComponent(params.bookSlug)}`;
  const html = renderTemplate(template, {
    logoUrl: getLogoUrl(),
    bookTitle: escapeHtml(params.bookTitle),
    bookAuthor: escapeHtml(params.bookAuthor),
    bookPrice: escapeHtml(params.bookPrice),
    bookUrl: escapeHtml(bookUrl),
    supportEmail: escapeHtml(supportEmail),
  });
  await dispatchEmail({
    senderName: "Thooral Pathippagam",
    to: params.email,
    subject: `நூல் வெளியானது: ${params.bookTitle} | தூறல் பதிப்பகம்`,
    html,
  });
};
