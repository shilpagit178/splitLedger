import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const SALT_ROUNDS = 10;

export async function hashPassword(plain) {
  if (typeof plain !== "string" || plain.length < 8) {
    throw new TypeError("password must be a string of at least 8 characters");
  }
  if (Buffer.byteLength(plain) > 72) {
    throw new TypeError("password is too long (72 bytes max)");   // bcrypt ignores anything past 72 bytes
  }
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain, hash) {
  if (typeof plain !== "string" || typeof hash !== "string") return false;
  return bcrypt.compare(plain, hash);
}

export function signToken(userId, secret, expiresIn = "1h") {
  if (!secret) throw new Error("JWT secret is not set");
  return jwt.sign({ sub: String(userId) }, secret, { algorithm: "HS256", expiresIn });
}

export function verifyToken(token, secret) {
  if (!secret) throw new Error("JWT secret is not set");
  return jwt.verify(token, secret, { algorithms: ["HS256"] });   // throws if forged or expired
}