import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, signToken, verifyToken } from "../src/services/auth.js";

const SECRET = "test-secret-with-enough-length-1234567890";

describe("passwords", () => {
  test("hash is not the password, and the right password verifies", async () => {
    const hash = await hashPassword("correct horse");
    assert.notEqual(hash, "correct horse");
    assert.equal(await verifyPassword("correct horse", hash), true);
  });

  test("wrong password fails", async () => {
    const hash = await hashPassword("correct horse");
    assert.equal(await verifyPassword("wrong horse!", hash), false);
  });

  test("same password gives different hashes (salt)", async () => {
    const [h1, h2] = await Promise.all([hashPassword("correct horse"), hashPassword("correct horse")]);
    assert.notEqual(h1, h2);
  });

  test("rejects short and over-long passwords", async () => {
    await assert.rejects(hashPassword("short"), TypeError);
    await assert.rejects(hashPassword("x".repeat(73)), TypeError);
  });
});

describe("tokens", () => {
  test("round trip returns the user id", () => {
    const token = signToken("user123", SECRET);
    assert.equal(verifyToken(token, SECRET).sub, "user123");
  });

  test("wrong secret is rejected", () => {
    const token = signToken("user123", SECRET);
    assert.throws(() => verifyToken(token, "a-different-secret-1234567890"), { name: "JsonWebTokenError" });
  });

  test("expired token is rejected", () => {
    const token = signToken("user123", SECRET, -10);
    assert.throws(() => verifyToken(token, SECRET), { name: "TokenExpiredError" });
  });

  test("tampered payload is rejected", () => {
    const [header, , signature] = signToken("user123", SECRET).split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ sub: "someone-else" })).toString("base64url");
    assert.throws(() => verifyToken([header, forgedPayload, signature].join("."), SECRET), { name: "JsonWebTokenError" });
  });
});