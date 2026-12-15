import express from "express";
import { computeNetBalances, simplifyDebts } from "./services/ledger.js";

const app = express();
app.use(express.json());   // middleware: parses JSON bodies into req.body

app.get("/health", (req, res) => res.json({ ok: true }));

app.post("/api/balances", (req, res) => {
  try {
    const balances = computeNetBalances(req.body.expenses);
    res.json({ balances, settlements: simplifyDebts(balances) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default app;