import mongoose from "mongoose";

const PARAM_LABELS = {
  teamId: "team id",
  taskId: "task id",
  memberId: "member id",
  announcementId: "announcement id",
  meetingId: "meeting id",
};

/**
 * Express middleware that validates one or more route parameters as MongoDB ObjectIds.
 */
export const validateObjectId = (...paramNames) => {
  return (req, res, next) => {
    for (const paramName of paramNames) {
      const value = req.params?.[paramName];
      if (value !== undefined && !mongoose.Types.ObjectId.isValid(value)) {
        const label = PARAM_LABELS[paramName] || paramName;
        return res.status(400).json({ message: `Invalid ${label}` });
      }
    }
    return next();
  };
};
