import mongoose from "mongoose";
import Group from "../models/Group.js";

// runs after requireAuth: loads the group only if the caller is a member
export async function requireMember(req, res, next) {
  const { groupId } = req.params;
  const group = mongoose.isValidObjectId(groupId)
    ? await Group.findOne({ _id: groupId, members: req.user._id })
    : null;
  if (!group) return res.status(404).json({ error: "group not found" });
  req.group = group;
  next();
}