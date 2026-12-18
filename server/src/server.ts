import "dotenv/config";

import app from "./app";
import connectDB from "./config/db";
import { ensureDefaultMembershipSetup, processMembershipExpiryAndReminders } from "./services/membershipService";

const PORT = process.env.PORT || 5000;

const startServer = async (): Promise<void> => {
  await connectDB();
  await ensureDefaultMembershipSetup();

  // Run expiry & reminder sync shortly after startup and every 6 hours
  setTimeout(() => {
    void processMembershipExpiryAndReminders().catch((err) =>
      console.error("Membership expiry job error:", err)
    );
  }, 15_000);

  setInterval(() => {
    void processMembershipExpiryAndReminders().catch((err) =>
      console.error("Membership expiry job error:", err)
    );
  }, 6 * 60 * 60 * 1000);

  app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
  });
};

startServer();
