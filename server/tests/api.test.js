import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Expense from "../src/models/Expense.js";
import User from "../src/models/User.js";

// must be set BEFORE the app is imported: the rate limiter reads it at import time
process.env.AUTH_RATE_LIMIT = "1000";
process.env.JWT_SECRET ??= "test-only-secret-with-enough-length-1234567890";
const { default: app } = await import("../src/app.js");

let server, base, group, expense;
const users = {};   // name -> { id, token }

async function api(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

const signup = (name) =>
  api("POST", "/api/auth/signup", {
    body: { name, email: `${name.toLowerCase()}@test.com`, password: "correct horse" },
  });

before(async () => {
  assert.ok(process.env.MONGO_URI, "MONGO_URI must be set");
  await mongoose.connect(process.env.MONGO_URI, { dbName: "splitledger_test" });
  assert.equal(mongoose.connection.name, "splitledger_test");   // safety: never touch the real database
  const models = Object.values(mongoose.models);
  await Promise.all(models.map((m) => m.init()));               // make sure the indexes exist
  await Promise.all(models.map((m) => m.deleteMany({})));       // start empty; indexes stay
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.name === "splitledger_test") {
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  }
  await mongoose.disconnect();
});

describe("auth", () => {
  test("signup returns a token and never the password hash", async () => {
    const { status, json } = await signup("Shilpa");
    assert.equal(status, 201);
    assert.equal(typeof json.token, "string");
    assert.equal(json.user.email, "shilpa@test.com");
    assert.equal(json.user.passwordHash, undefined);
    users.shilpa = { id: json.user.id, token: json.token };
  });

  test("signs up the other users", async () => {
    for (const name of ["Amit", "Rahul"]) {
      const { status, json } = await signup(name);
      assert.equal(status, 201);
      users[name.toLowerCase()] = { id: json.user.id, token: json.token };
    }
  });

  test("a second signup with the same email is 409", async () => {
    assert.equal((await signup("Shilpa")).status, 409);
  });

  test("invalid signup is 400 and names every bad field", async () => {
    const { status, json } = await api("POST", "/api/auth/signup", {
      body: { name: "X", email: "nope", password: "short" },
    });
    assert.equal(status, 400);
    const paths = json.issues.map((i) => i.path);
    assert.ok(paths.includes("email") && paths.includes("password"));
  });

  test("login works, and a wrong password gets the same generic 401 as an unknown email", async () => {
    const ok = await api("POST", "/api/auth/login", { body: { email: "shilpa@test.com", password: "correct horse" } });
    assert.equal(ok.status, 200);
    const bad = await api("POST", "/api/auth/login", { body: { email: "shilpa@test.com", password: "wrong horse!" } });
    const unknown = await api("POST", "/api/auth/login", { body: { email: "nobody@test.com", password: "wrong horse!" } });
    assert.equal(bad.status, 401);
    assert.deepStrictEqual(bad.json, unknown.json);
  });

  test("/me needs a valid token", async () => {
    assert.equal((await api("GET", "/api/auth/me")).status, 401);
    const { status, json } = await api("GET", "/api/auth/me", { token: users.shilpa.token });
    assert.equal(status, 200);
    assert.equal(json.user.id, users.shilpa.id);
  });
});

describe("groups", () => {
  test("create, then Amit joins twice and is listed once", async () => {
    const created = await api("POST", "/api/groups", { token: users.shilpa.token, body: { name: "Goa trip" } });
    assert.equal(created.status, 201);
    group = created.json.group;
    assert.equal(group.members.length, 1);

    for (let i = 0; i < 2; i++) {
      const joined = await api("POST", "/api/groups/join", {
        token: users.amit.token,
        body: { inviteCode: group.inviteCode },
      });
      assert.equal(joined.status, 200);
      assert.equal(joined.json.group.members.length, 2);
    }
  });

  test("a wrong invite code is 404", async () => {
    const { status } = await api("POST", "/api/groups/join", { token: users.rahul.token, body: { inviteCode: "wrongcode" } });
    assert.equal(status, 404);
  });

  test("an outsider gets 404 for the group, its expenses and its balances", async () => {
    for (const path of [`/api/groups/${group.id}`, `/api/groups/${group.id}/expenses`, `/api/groups/${group.id}/balances`]) {
      assert.equal((await api("GET", path, { token: users.rahul.token })).status, 404);
    }
  });

  test("only the creator can add guests, and group details identify guests", async () => {
    const path = `/api/groups/${group.id}/guests`;
    assert.equal((await api("POST", path, {
      token: users.amit.token,
      body: { name: "Guest One" },
    })).status, 403);

    const { status, json } = await api("POST", path, {
      token: users.shilpa.token,
      body: { name: "Guest One" },
    });
    assert.equal(status, 201);
    assert.deepStrictEqual(json.member, { id: json.member.id, name: "Guest One", guest: true });

    const guest = await User.findById(json.member.id).select("+passwordHash");
    assert.equal(guest.isGuest, true);
    assert.equal(typeof guest.passwordHash, "string");

    const details = await api("GET", `/api/groups/${group.id}`, { token: users.shilpa.token });
    assert.equal(details.status, 200);
    assert.ok(details.json.group.members.some((member) => member.id === json.member.id && member.guest === true));
  });
});

describe("expenses and balances", () => {
  const path = () => `/api/groups/${group.id}/expenses`;
  const body = (over = {}) => ({
    description: "Hotel",
    totalPaise: 300000,
    payer: users.shilpa.id,
    splitType: "equal",
    participants: [{ userId: users.shilpa.id }, { userId: users.amit.id }],
    ...over,
  });

  test("the server computes an equal split", async () => {
    const { status, json } = await api("POST", path(), { token: users.shilpa.token, body: body() });
    assert.equal(status, 201);
    assert.deepStrictEqual(json.expense.participants.map((p) => p.owedPaise), [150000, 150000]);
    expense = json.expense;
  });

  test("rejects exact amounts that do not add up", async () => {
    const bad = body({
      splitType: "exact",
      totalPaise: 1000,
      participants: [{ userId: users.shilpa.id, value: 400 }, { userId: users.amit.id, value: 500 }],
    });
    assert.equal((await api("POST", path(), { token: users.shilpa.token, body: bad })).status, 400);
  });

  test("rejects a payer outside the group", async () => {
    const { status } = await api("POST", path(), { token: users.shilpa.token, body: body({ payer: users.rahul.id }) });
    assert.equal(status, 400);
  });

  test("balances and settlements are correct", async () => {
    const { status, json } = await api("GET", `/api/groups/${group.id}/balances`, { token: users.amit.token });
    assert.equal(status, 200);
    assert.deepStrictEqual(json.balances, { [users.shilpa.id]: 150000, [users.amit.id]: -150000 });
    assert.deepStrictEqual(json.settlements, [{ from: users.amit.id, to: users.shilpa.id, amount: 150000 }]);
  });

  test("only the payer or the creator can delete", async () => {
    const url = `${path()}/${expense.id}`;
    assert.equal((await api("DELETE", url, { token: users.amit.token })).status, 403);
    assert.equal((await api("DELETE", url, { token: users.rahul.token })).status, 404);
    assert.equal((await api("DELETE", url, { token: users.shilpa.token })).status, 204);
  });

  test("after the delete everyone is settled", async () => {
    const { json } = await api("GET", `/api/groups/${group.id}/balances`, { token: users.shilpa.token });
    assert.deepStrictEqual(json.settlements, []);
  });
});

describe("group deletion", () => {
  test("only the creator can delete a group, and its expenses are deleted too", async () => {
    const { status: expenseStatus } = await api("POST", `/api/groups/${group.id}/expenses`, {
      token: users.shilpa.token,
      body: {
        description: "Cleanup test",
        totalPaise: 100,
        payer: users.shilpa.id,
        splitType: "equal",
        participants: [{ userId: users.shilpa.id }, { userId: users.amit.id }],
      },
    });
    assert.equal(expenseStatus, 201);

    const path = `/api/groups/${group.id}`;
    assert.equal((await api("DELETE", path, { token: users.amit.token })).status, 403);
    assert.equal((await api("DELETE", path, { token: users.shilpa.token })).status, 204);
    assert.equal(await Expense.countDocuments({ groupId: group.id }), 0);
    assert.equal(await User.countDocuments({ isGuest: true }), 0);
    assert.equal((await api("GET", path, { token: users.shilpa.token })).status, 404);
  });
});

describe("guests", () => {
  before(async () => {
    const created = await api("POST", "/api/groups", {
      token: users.shilpa.token,
      body: { name: "Guest test group" },
    });
    assert.equal(created.status, 201);
    group = created.json.group;

    const joined = await api("POST", "/api/groups/join", {
      token: users.amit.token,
      body: { inviteCode: group.inviteCode },
    });
    assert.equal(joined.status, 200);
  });

  const path = () => `/api/groups/${group.id}/guests`;
  let guestId;

  test("the creator adds a guest, who appears as a member without an email", async () => {
    const { status, json } = await api("POST", path(), { token: users.shilpa.token, body: { name: "Meera" } });
    assert.equal(status, 201);
    guestId = json.member.id;
    const details = await api("GET", `/api/groups/${group.id}`, { token: users.shilpa.token });
    const meera = details.json.group.members.find((m) => m.id === guestId);
    assert.equal(meera.name, "Meera");
    assert.equal(meera.guest, true);
    assert.equal(meera.email, undefined);
  });

  test("a non-creator member gets 403 and an outsider gets 404", async () => {
    assert.equal((await api("POST", path(), { token: users.amit.token, body: { name: "X" } })).status, 403);
    assert.equal((await api("POST", path(), { token: users.rahul.token, body: { name: "X" } })).status, 404);
  });

  test("an empty name is 400", async () => {
    assert.equal((await api("POST", path(), { token: users.shilpa.token, body: { name: "  " } })).status, 400);
  });

  test("a guest can be the payer of an expense", async () => {
    const body = {
      description: "Taxi", totalPaise: 20000, payer: guestId, splitType: "equal",
      participants: [{ userId: users.shilpa.id }, { userId: guestId }],
    };
    const { status } = await api("POST", `/api/groups/${group.id}/expenses`, { token: users.shilpa.token, body });
    assert.equal(status, 201);
    const bal = await api("GET", `/api/groups/${group.id}/balances`, { token: users.shilpa.token });
    assert.equal(bal.json.balances[guestId], 10000);
  });
});