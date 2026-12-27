import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import announcementRoutes from "./announcementRoutes.js";
import meetingRoutes from "./meetingRoutes.js";
import {
  createTeam,
  deleteTeam,
  getTeams,
  joinTeam,
  getTeamById,
  getTeamMember,
  addTeamMember,
  updateTeam,
  removeTeamMember,
  changeMemberRole,
} from "../controllers/teamController.js";

import taskRoutes from "./taskRoutes.js";
const router = express.Router();

router.param("teamId", validateObjectId("teamId"));
router.param("memberId", validateObjectId("memberId"));

router.post("/", protect, createTeam);
router.post("/join", protect, joinTeam);
router.get("/", protect, getTeams);

router.get("/:teamId/members", protect, getTeamMember);
router.post("/:teamId/members", protect, addTeamMember);

router.use("/:teamId/tasks", taskRoutes);
router.use("/:teamId/announcements", announcementRoutes);
router.use("/:teamId/meetings", meetingRoutes);
router.delete("/:teamId/members/:memberId", protect, removeTeamMember);
router.patch("/:teamId/members/:memberId/role", protect, changeMemberRole);
router.patch("/:teamId", protect, updateTeam);
router.delete("/:teamId", protect, deleteTeam);
router.get("/:teamId", protect, getTeamById);
export default router;
