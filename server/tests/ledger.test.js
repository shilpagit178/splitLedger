import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { computeNetBalances, simplifyDebts } from "../src/services/ledger.js";
import { splitEqual } from "../src/services/money.js";

// helper: exp("A", ["A", 100], ["B", 100]) builds an expense
const exp = (payer, ...pairs) => ({
    payer,
    participants: pairs.map(([userId, owedPaise]) => ({ userId, owedPaise })),
});

// helper: apply transactions to balances; everyone should end at 0
function applyTransactions(balances, transactions) {
    const result = { ...balances };
    for (const { from, to, amount } of transactions) {
        result[from] += amount;
        result[to] -= amount;
    }
    return result;
}

describe("computeNetBalances", () => {
    test("payer is owed the others' shares", () => {
        const balances = computeNetBalances([exp("A", ["A", 100], ["B", 100], ["C", 100])]);
        assert.deepStrictEqual(balances, { A: 200, B: -100, C: -100 });
    });

    test("a settlement cancels the debt", () => {
        const balances = computeNetBalances([
            exp("A", ["A", 100], ["B", 100], ["C", 100]),
            exp("B", ["A", 100]), // B pays A back 100
        ]);
        assert.deepStrictEqual(balances, { A: 100, B: 0, C: -100 });
    });

    test("no expenses gives empty balances", () => {
        assert.deepStrictEqual(computeNetBalances([]), {});
    });

    test("rejects bad input", () => {
        assert.throws(() => computeNetBalances("nope"), TypeError);
        assert.throws(() => computeNetBalances([exp("A", ["B", 10.5])]), TypeError);
        assert.throws(() => computeNetBalances([exp("A", ["B", -10])]), TypeError);
        assert.throws(() => computeNetBalances([{ payer: "A", participants: [] }]), TypeError);
        assert.throws(() => computeNetBalances([null]), TypeError);
        assert.throws(() => computeNetBalances([{ payer: "A", participants: [null] }]), TypeError);
        assert.throws(
            () => computeNetBalances([exp("A", ["B", Number.MAX_SAFE_INTEGER + 1])]),
            TypeError
        );
    });

    test("rejects totals and balances that overflow safe integers", () => {
        const big = Number.MAX_SAFE_INTEGER;

        // The payer's own shares cancel out, isolating the unsafe expense-total check.
        assert.throws(
            () => computeNetBalances([exp("A", ["A", big], ["A", big])]),
            RangeError
        );

        // Each expense is safe, but B's combined balance becomes unsafe.
        assert.throws(
            () => computeNetBalances([exp("A", ["B", big]), exp("C", ["B", big])]),
            RangeError
        );
    });

    test("property: balances always sum to 0 (using real splits)", () => {
        for (let total = 1; total <= 200; total++) {
            for (let n = 1; n <= 5; n++) {
                const shares = splitEqual(total, n);
                const participants = shares.map((s, i) => [`u${i}`, s]);
                const balances = computeNetBalances([exp("u0", ...participants)]);
                const sum = Object.values(balances).reduce((a, b) => a + b, 0);
                assert.strictEqual(sum, 0);
            }
        }
    });
});

describe("simplifyDebts", () => {
    test("debtors pay the person who paid", () => {
        assert.deepStrictEqual(
            simplifyDebts({ A: 200, B: -100, C: -100 }),
            [
                { from: "B", to: "A", amount: 100 },
                { from: "C", to: "A", amount: 100 },
            ]
        );
    });

    test("chain collapses: A owes B, B owes C becomes A pays C", () => {
        const balances = computeNetBalances([
            exp("B", ["A", 500]),
            exp("C", ["B", 500]),
        ]);
        assert.deepStrictEqual(simplifyDebts(balances), [{ from: "A", to: "C", amount: 500 }]);
    });

    test("everyone settled gives no transactions", () => {
        assert.deepStrictEqual(simplifyDebts({}), []);
        assert.deepStrictEqual(simplifyDebts({ A: 0, B: 0 }), []);
    });

    test("rejects balances that do not sum to 0, and floats", () => {
        assert.throws(() => simplifyDebts({ A: 100, B: -50 }), RangeError);
        assert.throws(() => simplifyDebts({ A: 50.5, B: -50.5 }), TypeError);
        assert.throws(() => simplifyDebts(null), TypeError);
        assert.throws(() => simplifyDebts([]), TypeError);
        assert.throws(
            () => simplifyDebts({ A: Number.MAX_SAFE_INTEGER + 1, B: -(Number.MAX_SAFE_INTEGER + 1) }),
            TypeError
        );
    });

    test("greedy is at most n-1 transfers but not always the minimum", () => {
        // optimal is 3 (C->B 4, D->A 3, E->A 2); greedy produces 4
        const balances = { A: 5, B: 4, C: -4, D: -3, E: -2 };
        const txs = simplifyDebts(balances);
        assert.strictEqual(txs.length, 4);
        assert.ok(txs.length <= 5 - 1);
    });

    test("property: everyone ends at 0 and count is at most n-1", () => {
        const cases = [
            { A: 200, B: -100, C: -100 },
            { A: 5, B: 4, C: -4, D: -3, E: -2 },
            { A: -700, B: 300, C: 400 },
            { A: 1, B: 1, C: 1, D: -3 },
        ];
        for (const balances of cases) {
            const txs = simplifyDebts(balances);
            const after = applyTransactions(balances, txs);
            assert.ok(Object.values(after).every((v) => v === 0));
            const nonZero = Object.values(balances).filter((v) => v !== 0).length;
            assert.ok(txs.length <= Math.max(nonZero - 1, 0));
            assert.ok(txs.every((t) => Number.isInteger(t.amount) && t.amount > 0));
        }
    });
});