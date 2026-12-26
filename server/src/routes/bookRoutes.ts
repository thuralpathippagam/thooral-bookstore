import { Router } from "express";

import upload from "../middleware/upload";
import {
  createBook,
  getBooks,
  getBookById,
  updateBook,
  deleteBook,
} from "../controllers/bookController";

import { protect, optionalProtect } from "../middleware/protect";
import { admin } from "../middleware/admin";
import { createRateLimiter } from "../middleware/rateLimit";
import { getBookReviews, saveBookReview } from "../controllers/reviewController";
import { getBookNotifyStatus, subscribeBookNotify } from "../controllers/bookNotifyController";

const router = Router();

const notifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "அதிக கோரிக்கைகள் அனுப்பப்பட்டுள்ளன. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.",
});

// Public routes
router.get("/", getBooks);
router.get("/:id/reviews", getBookReviews);
router.post("/:id/reviews", protect, saveBookReview);
router.get("/:id/notify-me/status", notifyLimiter, optionalProtect, getBookNotifyStatus);
router.post("/:id/notify-me", notifyLimiter, optionalProtect, subscribeBookNotify);
router.get("/:id", getBookById);

// Admin routes


router.post(
  "/",
  protect,
  admin,
  upload.array("images", 5),
  createBook
);

router.put("/:id", protect, admin, upload.array("images", 5), updateBook);

router.delete("/:id", protect, admin, deleteBook);

export default router;
