import { Router } from "express";
import ContactMessage from "../models/ContactMessage";
import { sendContactNotification } from "../services/emailService";
import { createRateLimiter } from "../middleware/rateLimit";

const router = Router();

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "அதிக செய்திகள் அனுப்பப்பட்டுள்ளன. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.",
});

router.post("/", contactLimiter, async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    const clean = {
      name: String(name || "").trim(),
      email: String(email || "").trim().toLowerCase(),
      subject: String(subject || "").trim(),
      message: String(message || "").trim(),
    };
    if (!clean.name || !clean.email || !clean.subject || !clean.message) {
      res.status(400).json({ success: false, message: "அனைத்து விவரங்களையும் நிரப்பவும்" });
      return;
    }
    if (clean.name.length > 100 || clean.subject.length > 200 || clean.message.length > 3000) {
      res.status(400).json({ success: false, message: "உள்ளீடு அளவு வரம்பை மீறியுள்ளது" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) {
      res.status(400).json({ success: false, message: "சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்" });
      return;
    }
    await ContactMessage.create(clean);
    void sendContactNotification(clean).catch((error) => console.error("Contact notification email failed:", error));
    res.status(201).json({ success: true, message: "உங்கள் செய்தி பெறப்பட்டது" });
  } catch (error) {
    console.error("Contact Error:", error);
    res.status(500).json({ success: false, message: "செய்தியை அனுப்ப முடியவில்லை" });
  }
});

export default router;
