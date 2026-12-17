import User from "../models/User.js";
import { verifyToken } from "../services/auth.js";

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "missing token" });
  }

  let user;
  try {
    const { sub } = verifyToken(token, process.env.JWT_SECRET);
    user = await User.findById(sub).select("name email");
  } catch {
    return res.status(401).json({ error: "invalid or expired token" });
  }
  if (!user) return res.status(401).json({ error: "user no longer exists" });

  req.user = user;
  next();   // outside the try, so later errors aren't mistaken for auth errors
}