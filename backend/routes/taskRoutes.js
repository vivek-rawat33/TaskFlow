import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  getAllUserTasks,
} from "../controllers/taskController.js";

const router = express.Router({ mergeParams: true });

router.param("taskId", validateObjectId("taskId"));

router.get("/all-my-tasks", protect, getAllUserTasks);
router.get("/", protect, getTasks);
router.post("/", protect, createTask);

router.patch("/:taskId", protect, updateTask);
router.delete("/:taskId", protect, deleteTask);

export default router;
