import express from "express";
import {
  getProperties,
  getProperty,
  createProperty,
  getPropertyLeases,
  deleteProperty,
  updatePropertyPhotos,
} from "../controllers/propertyControllers";
import { authMiddleware } from "../middleware/authMiddleware";

const router = express.Router();

router.get("/", getProperties);
router.get("/:id", getProperty);
router.post(
  "/",
  // authMiddleware(["manager"]), // TEMPORARILY DISABLED FOR TESTING
  createProperty
);
router.put(
  "/:id/photos",
  authMiddleware(["manager"]),
  updatePropertyPhotos
);
router.get("/:propertyId/leases", getPropertyLeases);
router.delete("/:id", authMiddleware(["manager"]), deleteProperty);

export default router;
