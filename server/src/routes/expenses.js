import { Router } from "express";
import mongoose from "mongoose";
import Group from "../models/Group.js";
import Expense from "../models/Expense.js";
import { requireAuth } from "../middleware/auth.js";
import { computeOwed } from "../services/splits.js";

const router = Router({ mergeParams: true });   // lets us read :groupId from the parent path
router.use(requireAuth);

const isText = (x) => typeof x === "string" && x.trim() !== "";
const publicExpense = (e) => ({
  id: e._id, groupId: e.groupId, payer: e.payer, description: e.description,
  totalPaise: e.totalPaise, splitType: e.splitType, createdAt: e.createdAt,
  participants: e.participants.map((p) => ({ userId: p.userId, owedPaise: p.owedPaise })),
});

// returns the group only if the caller is a member; otherwise answers 404 itself
async function loadMemberGroup(req, res) {
  const { groupId } = req.params;
  const group = mongoose.isValidObjectId(groupId)
    ? await Group.findOne({ _id: groupId, members: req.user._id })
    : null;
  if (!group) res.status(404).json({ error: "group not found" });
  return group;
}

router.post("/", async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;

  const { description, totalPaise, payer, splitType, participants } = req.body ?? {};
  if (!isText(description) || !isText(payer)) {
    return res.status(400).json({ error: "description and payer are required" });
  }

  const owed = computeOwed(splitType, totalPaise, participants);   // TypeError/RangeError -> 400

  const memberIds = new Set(group.members.map(String));
  if (!memberIds.has(payer)) {
    return res.status(400).json({ error: "payer must be a group member" });
  }
  if (owed.some((p) => !memberIds.has(p.userId))) {
    return res.status(400).json({ error: "every participant must be a group member" });
  }

  const expense = await Expense.create({
    groupId: group._id, payer, description, totalPaise, splitType, participants: owed,
  });
  res.status(201).json({ expense: publicExpense(expense) });
});

router.get("/", async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;
  const expenses = await Expense.find({ groupId: group._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ expenses: expenses.map(publicExpense) });
});

export default router;