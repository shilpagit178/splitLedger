import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRouter from "./routes/auth.js";
import groupsRouter from "./routes/groups.js";
import expensesRouter from "./routes/expenses.js";
import balancesRouter from "./routes/balances.js";

const app = express();

// Behind Render's proxy, trust the forwarded client IP only in production.
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({
  origin: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim()),
}));
app.use(express.json());

app.get("/health", (req, res) => res.json({ ok: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT ?? 20),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "too many attempts, try again later" },
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/signup", authLimiter);

app.use("/api/auth", authRouter);
app.use("/api/groups", groupsRouter);
app.use("/api/groups/:groupId/expenses", expensesRouter);
app.use("/api/groups/:groupId/balances", balancesRouter);

app.use((req, res) => res.status(404).json({ error: "not found" }));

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