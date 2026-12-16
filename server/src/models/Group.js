import mongoose from "mongoose";
import crypto from "node:crypto";

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    members: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      validate: [(arr) => arr.length >= 1, "group needs at least one member"],
    },
    inviteCode: {
      type: String,
      unique: true,
      default: () => crypto.randomBytes(5).toString("hex"),
    },
  },
  { timestamps: true }
);

export default mongoose.model("Group", groupSchema);