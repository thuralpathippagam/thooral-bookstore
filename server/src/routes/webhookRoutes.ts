import { Router } from "express";
import { handleRazorpayWebhook } from "../controllers/membershipController";

const router = Router();

router.post("/razorpay", handleRazorpayWebhook);

export default router;
