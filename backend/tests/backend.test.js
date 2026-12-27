import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { validateTaskInput } from "../utils/validateTask.js";
import { validateObjectId } from "../middleware/validateObjectId.js";
import { notFound, errorHandler } from "../middleware/errorHandler.js";
import { generateInviteCode } from "../models/teamModel.js";
import { joinTeam } from "../controllers/teamController.js";

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("validateTaskInput accepts valid task creation payload", () => {
  const result = validateTaskInput({
    title: "Implement authentication",
    description: "JWT login and Google OAuth",
    status: "in-progress",
    priority: "high",
    dueDate: "2026-12-31",
  });

  assert.equal(result.isValid, true);
  assert.deepEqual(result.errors, {});
});

test("validateTaskInput rejects missing, short, or invalid fields", () => {
  const result = validateTaskInput({
    title: "Hi",
    status: "unknown",
    priority: "urgent",
    dueDate: "not-a-date",
  });

  assert.equal(result.isValid, false);
  assert.equal(result.errors.title, "Title must be at least 3 characters");
  assert.equal(result.errors.status, "Invalid task status");
  assert.equal(result.errors.priority, "Invalid task priority");
  assert.equal(result.errors.dueDate, "Invalid due date");
});

test("validateTaskInput allows partial updates without title", () => {
  const result = validateTaskInput({ status: "completed" }, true);
  assert.equal(result.isValid, true);
  assert.deepEqual(result.errors, {});
});

test("validateObjectId allows valid ObjectIds and calls next", () => {
  const middleware = validateObjectId("teamId", "taskId");
  const req = {
    params: {
      teamId: new mongoose.Types.ObjectId().toString(),
      taskId: new mongoose.Types.ObjectId().toString(),
    },
  };
  const res = createMockRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.body, null);
});

test("validateObjectId returns 400 for invalid ObjectId params", () => {
  const middleware = validateObjectId("teamId");
  const req = { params: { teamId: "not-an-object-id" } };
  const res = createMockRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: "Invalid team id" });
});

test("errorHandler maps Mongoose CastError to 400", () => {
  const req = {};
  const res = createMockRes();
  const err = new Error("Cast failed");
  err.name = "CastError";
  err.path = "teamId";

  errorHandler(err, req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, "Invalid teamId");
});

test("notFound sets 404 status and passes error to next", () => {
  const req = { originalUrl: "/api/missing" };
  const res = createMockRes();
  let capturedErr = null;

  notFound(req, res, (err) => {
    capturedErr = err;
  });

  assert.equal(res.statusCode, 404);
  assert.match(capturedErr.message, /\/api\/missing/);
});

test("generateInviteCode returns 8 unambiguous uppercase alphanumeric chars", () => {
  const code = generateInviteCode();
  assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
});

test("joinTeam returns 400 when Team ID is missing", async () => {
  const req = { body: { inviteCode: "   " }, user: { _id: new mongoose.Types.ObjectId() } };
  const res = createMockRes();
  let nextErr = null;

  await joinTeam(req, res, (err) => {
    nextErr = err;
  });

  assert.equal(nextErr, null);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: "Team ID is required" });
});
