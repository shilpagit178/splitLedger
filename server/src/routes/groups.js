import { Router } from "express";
import Group from "../models/Group.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);   // every route below needs a logged-in user

const isText = (x) => typeof x === "string" && x.trim() !== "";
const publicGroup = (g) => ({
  id: g._id, name: g.name, members: g.members, inviteCode: g.inviteCode, createdAt: g.createdAt,
});

router.post("/", async (req, res) => {
  const { name } = req.body ?? {};
  if (!isText(name)) return res.status(400).json({ error: "name is required" });
  const group = await Group.create({ name, createdBy: req.user._id, members: [req.user._id] });
  res.status(201).json({ group: publicGroup(group) });
});

router.get("/", async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).sort({ createdAt: -1 });
  res.json({ groups: groups.map(publicGroup) });
});

router.post("/join", async (req, res) => {
  const { inviteCode } = req.body ?? {};
  if (!isText(inviteCode)) return res.status(400).json({ error: "inviteCode is required" });
  const group = await Group.findOneAndUpdate(
    { inviteCode: inviteCode.trim() },
    { $addToSet: { members: req.user._id } },
    { returnDocument: "after" }
  );
  if (!group) return res.status(404).json({ error: "invalid invite code" });
  res.json({ group: publicGroup(group) });
});

export default router;