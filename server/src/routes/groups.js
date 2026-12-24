import { Router } from "express";
import crypto from "node:crypto";
import Expense from "../models/Expense.js";
import Group from "../models/Group.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { requireMember } from "../middleware/group.js";
import { validate } from "../middleware/validate.js";
import { hashPassword } from "../services/auth.js";
import { createGroupSchema, guestSchema, joinGroupSchema } from "../validation/schemas.js";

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
  const users = await User.find({ _id: { $in: req.group.members } }).select("name isGuest");
  res.json({
    group: {
      ...publicGroup(req.group),
      createdBy: req.group.createdBy,
      members: users.map((u) => ({ id: u._id, name: u.name, guest: !!u.isGuest })),
    },
  });
});

router.post("/:groupId/guests", requireMember, validate(guestSchema), async (req, res) => {
  if (String(req.group.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ error: "only the group creator can add people" });
  }
  if (req.group.members.length >= 50) return res.status(400).json({ error: "group is full" });

  const guest = await User.create({
    name: req.body.name,
    email: `guest-${crypto.randomUUID()}@guest.invalid`,
    passwordHash: await hashPassword(crypto.randomBytes(24).toString("hex")),
    isGuest: true,
  });
  await Group.updateOne({ _id: req.group._id }, { $addToSet: { members: guest._id } });
  res.status(201).json({ member: { id: guest._id, name: guest.name, guest: true } });
});

router.delete("/:groupId", requireMember, async (req, res) => {
  if (String(req.group.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ error: "only the group creator can delete the group" });
  }
  await User.deleteMany({ _id: { $in: req.group.members }, isGuest: true });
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