import { Router } from "express";
import { protect } from "../middleware/protect";
import {
  createMembershipCheckout,
  getMyMembership,
  getMyMembershipHistory,
  getPublicMembershipPlans,
  previewCartMembershipDiscount,
  verifyMembershipPayment,
} from "../controllers/membershipController";

const router = Router();

router.get("/plans", getPublicMembershipPlans);
router.get("/my-membership", protect, getMyMembership);
router.get("/history", protect, getMyMembershipHistory);
router.post("/discount-preview", protect, previewCartMembershipDiscount);
router.post("/checkout", protect, createMembershipCheckout);
router.post("/verify-payment", protect, verifyMembershipPayment);

export default router;
