import { Router } from "express";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";
import { requireAuth } from "../middleware/auth.js";
import { requireMember } from "../middleware/group.js";
import { validate } from "../middleware/validate.js";
import { computeOwed } from "../services/splits.js";
import { expenseSchema } from "../validation/schemas.js";

const router = Router({ mergeParams: true });   // lets us read :groupId from the parent path
router.use(requireAuth, requireMember);

const publicExpense = (e) => ({
  id: e._id, groupId: e.groupId, payer: e.payer, description: e.description,
  totalPaise: e.totalPaise, splitType: e.splitType, createdAt: e.createdAt,
  participants: e.participants.map((p) => ({ userId: p.userId, owedPaise: p.owedPaise })),
});

router.post("/", validate(expenseSchema), async (req, res) => {
  const group = req.group;
  const { description, totalPaise, payer, splitType, participants } = req.body;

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

router.delete("/:expenseId", async (req, res) => {
  const { expenseId } = req.params;
  const expense = mongoose.isValidObjectId(expenseId)
    ? await Expense.findOne({ _id: expenseId, groupId: req.group._id })
    : null;
  if (!expense) return res.status(404).json({ error: "expense not found" });

  const isPayer = String(expense.payer) === String(req.user._id);
  const isCreator = String(req.group.createdBy) === String(req.user._id);
  if (!isPayer && !isCreator) {
    return res.status(403).json({ error: "only the payer or the group creator can delete this expense" });
  }

  await expense.deleteOne();
  res.status(204).end();   // 204 = success, nothing to send back
});

export default router;