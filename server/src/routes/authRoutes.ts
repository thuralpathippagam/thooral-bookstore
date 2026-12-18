import { Router } from "express";
import { protect } from "../middleware/protect";
import { createRateLimiter } from "../middleware/rateLimit";

import {
  registerUser,
  loginUser,
  googleLogin,
  logoutUser,
  verifyEmail,
  verifyEmailOtp,
  resendVerificationEmail,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
  updateProfile,
} from "../controllers/authController";

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts. Please try again in a few minutes.",
});

router.post("/register", authRateLimiter, registerUser);
router.post("/login", authRateLimiter, loginUser);
router.post("/google", authRateLimiter, googleLogin);
router.get(
  "/verify-email/:token",
  authRateLimiter,
  verifyEmail
);

router.post(
  "/verify-email-otp",
  authRateLimiter,
  verifyEmailOtp
);

router.post(
  "/resend-verification",
  authRateLimiter,
  resendVerificationEmail
);

router.get("/me", protect, getMe);
router.post("/logout", logoutUser);
router.post("/forgot-password", authRateLimiter, forgotPassword);
router.post("/reset-password", authRateLimiter, resetPassword);
router.post("/change-password", protect, authRateLimiter, changePassword);
router.patch("/profile", protect, updateProfile);


export default router;
