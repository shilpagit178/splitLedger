import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { computeOwed } from "../src/services/splits.js";

const P = (...vals) => vals.map((value, i) => ({ userId: `u${i}`, value }));

describe("computeOwed", () => {
  test("equal split ignores values and keeps order", () => {
    assert.deepStrictEqual(
      computeOwed("equal", 10000, [{ userId: "a" }, { userId: "b" }, { userId: "c" }]),
      [{ userId: "a", owedPaise: 3334 }, { userId: "b", owedPaise: 3333 }, { userId: "c", owedPaise: 3333 }]
    );
  });

  test("exact split passes amounts through", () => {
    assert.deepStrictEqual(computeOwed("exact", 100, P(30, 70)),
      [{ userId: "u0", owedPaise: 30 }, { userId: "u1", owedPaise: 70 }]);
  });

  test("percentage uses basis points", () => {
    assert.deepStrictEqual(computeOwed("percentage", 10000, P(2500, 7500)),
      [{ userId: "u0", owedPaise: 2500 }, { userId: "u1", owedPaise: 7500 }]);
  });

  test("shares split proportionally", () => {
    assert.deepStrictEqual(computeOwed("shares", 90000, P(2, 1)),
      [{ userId: "u0", owedPaise: 60000 }, { userId: "u1", owedPaise: 30000 }]);
  });

  test("rejects an unknown split type", () => {
    assert.throws(() => computeOwed("weird", 100, P(1, 1)), TypeError);
  });

  test("rejects duplicate participants", () => {
    assert.throws(() => computeOwed("equal", 100, [{ userId: "a" }, { userId: "a" }]), TypeError);
  });

  test("rejects empty or malformed participants", () => {
    assert.throws(() => computeOwed("equal", 100, []), TypeError);
    assert.throws(() => computeOwed("equal", 100, [null]), TypeError);
    assert.throws(() => computeOwed("equal", 100, [{}]), TypeError);
  });

  test("exact amounts that do not add up give RangeError", () => {
    assert.throws(() => computeOwed("exact", 100, P(30, 60)), RangeError);
  });
});