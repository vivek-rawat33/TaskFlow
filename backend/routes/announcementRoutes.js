import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import {
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
} from "../controllers/announcementController.js";

const router = express.Router({ mergeParams: true });

router.param("announcementId", validateObjectId("announcementId"));

router.get("/", protect, getAnnouncements);
router.post("/", protect, createAnnouncement);
router.delete("/:announcementId", protect, deleteAnnouncement);

export default router;
