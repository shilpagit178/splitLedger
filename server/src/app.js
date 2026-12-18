import express from "express";
import authRouter from "./routes/auth.js";
import groupsRouter from "./routes/groups.js";
import expensesRouter from "./routes/expenses.js";
import balancesRouter from "./routes/balances.js";
import { computeNetBalances, simplifyDebts } from "./services/ledger.js";

const app = express();
app.use(express.json());   // middleware: parses JSON bodies into req.body
app.use("/api/auth", authRouter);
app.use("/api/groups", groupsRouter);
app.use("/api/groups/:groupId/expenses", expensesRouter);
app.use("/api/groups/:groupId/balances", balancesRouter);

app.get("/health", (req, res) => res.json({ ok: true }));

app.post("/api/balances", (req, res) => {
  try {
    const balances = computeNetBalances(req.body.expenses);
    res.json({ balances, settlements: simplifyDebts(balances) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// error handler: Express recognises it by its 4 parameters
app.use((err, req, res, next) => {
  if (err instanceof TypeError || err instanceof RangeError) return res.status(400).json({ error: err.message });
  if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: "email already registered" });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });  // e.g. bad JSON body
  console.error(err);
  res.status(500).json({ error: "internal server error" });
});

export default app;