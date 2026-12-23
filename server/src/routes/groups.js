import { Router } from "express";
import Expense from "../models/Expense.js";
import Group from "../models/Group.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { requireMember } from "../middleware/group.js";
import { validate } from "../middleware/validate.js";
import { createGroupSchema, joinGroupSchema } from "../validation/schemas.js";

const router = Router();
router.use(requireAuth);   // every route below needs a logged-in user

const publicGroup = (g) => ({
  id: g._id, name: g.name, members: g.members, inviteCode: g.inviteCode, createdAt: g.createdAt,
});

router.post("/", validate(createGroupSchema), async (req, res) => {
  const group = await Group.create({ name: req.body.name, createdBy: req.user._id, members: [req.user._id] });
  res.status(201).json({ group: publicGroup(group) });
});

router.get("/", async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).sort({ createdAt: -1 });
  res.json({ groups: groups.map(publicGroup) });
});

router.get("/:groupId", requireMember, async (req, res) => {
  const users = await User.find({ _id: { $in: req.group.members } }).select("name");
  res.json({
    group: {
      ...publicGroup(req.group),
      createdBy: req.group.createdBy,
      members: users.map((u) => ({ id: u._id, name: u.name })),
    },
  });
});

router.delete("/:groupId", requireMember, async (req, res) => {
  if (String(req.group.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ error: "only the group creator can delete the group" });
  }
  await Expense.deleteMany({ groupId: req.group._id });
  await req.group.deleteOne();
  res.status(204).end();
});

router.post("/join", validate(joinGroupSchema), async (req, res) => {
  const group = await Group.findOneAndUpdate(
    { inviteCode: req.body.inviteCode },
    { $addToSet: { members: req.user._id } },
    { returnDocument: "after" }
  );
  if (!group) return res.status(404).json({ error: "invalid invite code" });
  res.json({ group: publicGroup(group) });
});

export default router;