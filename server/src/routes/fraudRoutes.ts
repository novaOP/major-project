import express from "express";
import {
  reportFraud,
  getFraudReports,
  updateFraudReportStatus,
  getFraudStats,
} from "../controllers/fraudControllers";
import { authMiddleware } from "../middleware/authMiddleware";

const router = express.Router();

// Report fraud (requires authentication)
router.post("/report", authMiddleware(["tenant", "manager"]), reportFraud);

// Get fraud reports for a property (public)
router.get("/property/:propertyId", getFraudReports);

// Get fraud statistics for a property (public)
router.get("/stats/:propertyId", getFraudStats);

// Update fraud report status (requires manager authentication)
router.patch("/:reportId/status", authMiddleware(["manager"]), updateFraudReportStatus);

export default router; 