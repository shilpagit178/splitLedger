import { Router } from "express";
import User from "../models/User.js";
import { hashPassword, verifyPassword, signToken } from "../services/auth.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const isText = (x) => typeof x === "string" && x.trim() !== "";
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (!isText(name) || !isText(email) || typeof password !== "string") {
    return res.status(400).json({ error: "name, email and password are required" });
  }
  const passwordHash = await hashPassword(password);               // TypeError if weak
  const user = await User.create({ name, email, passwordHash });   // code 11000 if duplicate
  res.status(201).json({ token: signToken(user._id, process.env.JWT_SECRET), user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!isText(email) || typeof password !== "string") {
    return res.status(400).json({ error: "email and password are required" });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!ok) return res.status(401).json({ error: "invalid email or password" });
  res.json({ token: signToken(user._id, process.env.JWT_SECRET), user: publicUser(user) });
});

router.get("/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;