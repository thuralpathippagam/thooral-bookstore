import { Response } from "express";
import { Types } from "mongoose";
import Book from "../models/Book";
import BookNotifyRequest from "../models/BookNotifyRequest";
import { AuthRequest } from "../middleware/protect";
import { sendBookLaunchNotificationEmail } from "../services/emailService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const findBookByIdOrSlug = async (idOrSlug: string) => {
  const trimmed = idOrSlug.trim();
  if (!trimmed) return null;
  if (Types.ObjectId.isValid(trimmed)) {
    const byId = await Book.findById(trimmed).lean();
    if (byId) return byId;
  }
  return Book.findOne({ slug: trimmed }).lean();
};

const formatBookPriceLabel = (book: {
  bookType?: string;
  price: number;
  salePrice?: number;
  pdfPrice?: number;
  pdfSalePrice?: number;
}): string => {
  const effectivePrice =
    book.bookType === "ebook"
      ? (book.pdfSalePrice ?? book.pdfPrice ?? book.salePrice ?? book.price)
      : (book.salePrice ?? book.price);
  return `₹${Number(effectivePrice || 0).toLocaleString("en-IN")}`;
};

export const subscribeBookNotify = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const book = await findBookByIdOrSlug(idParam);

    if (!book || book.isActive === false) {
      res.status(404).json({ success: false, message: "Book not found" });
      return;
    }

    if (!book.isUpcoming) {
      res.status(400).json({
        success: false,
        message: "இந்த நூல் ஏற்கனவே வெளியிடப்பட்டுவிட்டது.",
      });
      return;
    }

    const rawEmail = typeof req.body?.email === "string" ? req.body.email : req.user?.email || "";
    const email = rawEmail.trim().toLowerCase();

    if (!email || !EMAIL_PATTERN.test(email)) {
      res.status(400).json({
        success: false,
        message: "சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.",
      });
      return;
    }

    const rawFormat = req.body?.format;
    const format: "physical" | "ebook" | "any" =
      rawFormat === "physical" || rawFormat === "ebook" ? rawFormat : "any";

    const existing = await BookNotifyRequest.findOne({ bookId: book._id, email });
    if (existing && existing.status === "pending") {
      res.status(200).json({
        success: true,
        alreadySubscribed: true,
        email,
        message: "இந்த நூல் வெளியிடப்படும்போது உங்களுக்கு மின்னஞ்சல் மூலம் அறிவிக்கப்படும்.",
      });
      return;
    }

    await BookNotifyRequest.findOneAndUpdate(
      { bookId: book._id, email },
      {
        $set: {
          userId: req.user?.id ? new Types.ObjectId(req.user.id) : existing?.userId,
          format,
          status: "pending",
        },
        $unset: { notifiedAt: 1 },
      },
      { upsert: true, new: true }
    );

    res.status(201).json({
      success: true,
      alreadySubscribed: false,
      email,
      message: "அறிவிப்பு பதிவு செய்யப்பட்டது! நூல் வெளியிடப்படும்போது உங்களுக்கு மின்னஞ்சல் அனுப்பப்படும்.",
    });
  } catch (error) {
    console.error("Subscribe Book Notify Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getBookNotifyStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Only evaluate status for the authenticated user's own session email to prevent email enumeration
    const email = (req.user?.email || "").trim().toLowerCase();
    if (!email || !EMAIL_PATTERN.test(email)) {
      res.status(200).json({ success: true, subscribed: false });
      return;
    }

    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const book = await findBookByIdOrSlug(idParam);
    if (!book || book.isActive === false) {
      res.status(200).json({ success: true, subscribed: false });
      return;
    }

    const exists = await BookNotifyRequest.exists({
      bookId: book._id,
      email,
      status: "pending",
    });

    res.status(200).json({
      success: true,
      subscribed: Boolean(exists),
      email: exists ? email : undefined,
    });
  } catch (error) {
    console.error("Get Book Notify Status Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const notifyUpcomingBookSubscribers = async (book: {
  _id: Types.ObjectId;
  title: string;
  author: string;
  slug: string;
  bookType?: string;
  price: number;
  salePrice?: number;
  pdfPrice?: number;
  pdfSalePrice?: number;
}): Promise<void> => {
  const pendingRequests = await BookNotifyRequest.find({
    bookId: book._id,
    status: "pending",
  }).lean();

  if (!pendingRequests.length) return;

  const bookPrice = formatBookPriceLabel(book);
  const batchSize = 5;

  for (let i = 0; i < pendingRequests.length; i += batchSize) {
    const batch = pendingRequests.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map((item) =>
        sendBookLaunchNotificationEmail({
          email: item.email,
          bookTitle: book.title,
          bookAuthor: book.author,
          bookPrice,
          bookSlug: book.slug,
        })
      )
    );

    const notifiedIds = batch
      .filter((_, index) => results[index]?.status === "fulfilled")
      .map((item) => item._id);

    if (notifiedIds.length) {
      await BookNotifyRequest.updateMany(
        { _id: { $in: notifiedIds } },
        { $set: { status: "notified", notifiedAt: new Date() } }
      );
    }
  }
};
