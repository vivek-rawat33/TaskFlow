import crypto from "crypto";
import mongoose from "mongoose";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateInviteCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

const teamSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Team name is required"],
      maxlength: [50, "Team name cannot exceed 50 characters"],
      minlength: [3, "Team name must be at least 3 characters"],
      trim: true,
    },
    description: {
      type: String,
      maxlength: [200, "Description cannot exceed 200 characters"],
      trim: true,
    },
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

teamSchema.pre("save", async function () {
  if (!this.inviteCode) {
    this.inviteCode = generateInviteCode();
  }
});

const Team = mongoose.model("Team", teamSchema);
export default Team;
