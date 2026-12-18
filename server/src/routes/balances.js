import { Router } from "express";
import Expense from "../models/Expense.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { requireMember } from "../middleware/group.js";
import { computeNetBalances, simplifyDebts } from "../services/ledger.js";

const router = Router({ mergeParams: true });
router.use(requireAuth, requireMember);

router.get("/", async (req, res) => {
  const expenses = await Expense.find({ groupId: req.group._id });

  const balances = computeNetBalances(
    expenses.map((e) => ({
      payer: String(e.payer),
      participants: e.participants.map((p) => ({ userId: String(p.userId), owedPaise: p.owedPaise })),
    }))
  );
  const settlements = simplifyDebts(balances);

  const users = await User.find({ _id: { $in: req.group.members } }).select("name");
  const people = Object.fromEntries(users.map((u) => [String(u._id), u.name]));

  res.json({ balances, settlements, people });
});

export default router;