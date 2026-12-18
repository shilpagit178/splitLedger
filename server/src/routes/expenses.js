import { Router } from "express";
import Expense from "../models/Expense.js";
import { requireAuth } from "../middleware/auth.js";
import { requireMember } from "../middleware/group.js";
import { computeOwed } from "../services/splits.js";

const router = Router({ mergeParams: true });   // lets us read :groupId from the parent path
router.use(requireAuth, requireMember);

const isText = (x) => typeof x === "string" && x.trim() !== "";
const publicExpense = (e) => ({
  id: e._id, groupId: e.groupId, payer: e.payer, description: e.description,
  totalPaise: e.totalPaise, splitType: e.splitType, createdAt: e.createdAt,
  participants: e.participants.map((p) => ({ userId: p.userId, owedPaise: p.owedPaise })),
});

router.post("/", async (req, res) => {
  const group = req.group;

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
  const group = req.group;
  const expenses = await Expense.find({ groupId: group._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ expenses: expenses.map(publicExpense) });
});

export default router;