import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { splitEqual, splitExact, splitByBasisPoints, splitShares } from "../src/services/money.js";

describe("splitEqual", () => {
    test("splits 100 rupees across 3 people", () => {
        assert.deepStrictEqual(splitEqual(10000, 3), [3334, 3333, 3333]);
    });

    test("splits 10000 rupees across 4 people", () => {
        assert.deepStrictEqual(splitEqual(1000000, 4), [250000, 250000, 250000, 250000]);
    });

    test("splits 1 paisa across 3 people", () => {
        assert.deepStrictEqual(splitEqual(1, 3), [1, 0, 0]);
    });

    test("rejects a fractional or negative total", () => {
        assert.throws(() => splitEqual(100.5, 3), TypeError);
        assert.throws(() => splitEqual(-100, 3), TypeError);
    });

    test("rejects a zero or non-integer person count", () => {
        assert.throws(() => splitEqual(100, 0), TypeError);
        assert.throws(() => splitEqual(100, 2.5), TypeError);
    });

    test("property: shares sum to the total, differ by at most 1, and match the person count", () => {
        for (let total = 1; total <= 1000; total++) {
            for (let n = 1; n <= 5; n++) {
                const shares = splitEqual(total, n);
                const sum = shares.reduce((acc, val) => acc + val, 0);

                //confirms full amount is returned, no more, no less
                assert.strictEqual(sum, total);
                //confirms shares are fairly disributed
                assert.ok(Math.max(...shares) - Math.min(...shares) <= 1);
                //confirms the correct number of shares is returned
                assert.strictEqual(shares.length, n);
            }
        }
    });
});

describe("splitExact", () => {
    test("returns amounts when they sum to the total", () => {
        assert.deepStrictEqual(splitExact(100, [30, 30, 40]), [30, 30, 40]);
    });

    test("rejects a wrong sum", () => {
        assert.throws(() => splitExact(100, [30, 30, 39]), RangeError);
    });

    test("rejects fractional amounts", () => {
        assert.throws(() => splitExact(100, [30.5, 30, 39.5]), TypeError);
    });

    test("rejects an empty array", () => {
        assert.throws(() => splitExact(100, []), TypeError);
    });

    test("rejects a negative amount", () => {
        assert.throws(() => splitExact(100, [50, -1, 51]), TypeError);
    });

    test("rejects a non-array input", () => {
        assert.throws(() => splitExact(100, "30,30,40"), TypeError);
    });

    test("rejects an invalid total", () => {
        assert.throws(() => splitExact(100.5, [30, 30, 40]), TypeError);
        assert.throws(() => splitExact("100", [30, 30, 40]), TypeError);
    });

    test("returns a copy of the amounts", () => {
        const amounts = [30, 30, 40];
        const result = splitExact(100, amounts);

        result[0] = 0;

        assert.deepStrictEqual(amounts, [30, 30, 40]);
    });
});

describe("splitShares", () => {
    test("returns correct shares for proportional weights", () => {
        assert.deepStrictEqual(
            splitShares(10000, [2, 1, 1]),
            [5000, 2500, 2500]
        );
    });

    test("matches splitEqual for equal weights", () => {
        assert.deepStrictEqual(
            splitShares(100, [1, 1, 1]),
            splitEqual(100, 3)
        );
    });

    test("gives zero weight people zero paise", () => {
        assert.deepStrictEqual(splitShares(1, [0, 1, 1]), [0, 1, 0]);
    });

    test("rejects an invalid total", () => {
        assert.throws(() => splitShares(100.5, [1, 2, 3]), TypeError);
        assert.throws(() => splitShares("100", [1, 2, 3]), TypeError);
    });

    test("rejects an invalid shares array", () => {
        assert.throws(() => splitShares(100, []), TypeError);
        assert.throws(() => splitShares(100, [1, 2, -3]), TypeError);
        assert.throws(() => splitShares(100, [1, 2, 3.5]), TypeError);
    });

    test("rejects a zero sum of shares", () => {
        assert.throws(() => splitShares(100, [0, 0, 0]), RangeError);
    });

    test("property: shares sum to the total and zero weights receive zero", () => {
        const totals = [1, 10, 100, 1000, 10000];
        const weightArrays = [
            [2, 1, 1],
            [0, 1, 1],
            [1, 1, 1],
            [3, 0, 2]
        ];

        for (const total of totals) {
            for (const weights of weightArrays) {
                const shares = splitShares(total, weights);

                //confirms full amount is returned, no more, no less
                assert.strictEqual(
                    shares.reduce((sum, share) => sum + share, 0),
                    total
                );

                //confirms a person with a zero weight never receives paise
                weights.forEach((weight, index) => {
                    if (weight === 0) {
                        assert.strictEqual(shares[index], 0);
                    }
                });
            }
        }
    });
});

describe("splitByBasisPoints", () => {
    test("returns correct shares for valid basis points", () => {
        assert.deepStrictEqual(
            splitByBasisPoints(10000, [3333, 3333, 3334]),
            [3333, 3333, 3334]
        );
    });

    test("distributes a one-paisa remainder to the largest fractional share", () => {
        //confirms leftover paisa goes to the largest fractional share
        assert.deepStrictEqual(splitByBasisPoints(1, [0, 5000, 5000]), [0, 1, 0]);
    });

    test("rejects invalid basis points", () => {
        assert.throws(() => splitByBasisPoints(10000, [3333, 3333, 3333]), RangeError);
        assert.throws(() => splitByBasisPoints(10000, [3333.5, 3333, 3333]), TypeError);
        assert.throws(() => splitByBasisPoints(10000, [3333, -1, 3334]), TypeError);
        assert.throws(() => splitByBasisPoints(10000, []), TypeError);
    });

    test("rejects invalid totals and non-array input", () => {
        assert.throws(() => splitByBasisPoints(100.5, [5000, 5000]), TypeError);
        assert.throws(() => splitByBasisPoints(100, "5000,5000"), TypeError);
    });

    test("property: shares sum to the total", () => {
        const totals = [1, 10, 100, 1000, 10000];
        const basisPointArrays = [
            [3333, 3333, 3334],
            [0, 5000, 5000],
            [1000, 2000, 7000]
        ];

        for (const total of totals) {
            for (const basisPoints of basisPointArrays) {
                const shares = splitByBasisPoints(total, basisPoints);
                assert.strictEqual(shares.reduce((sum, share) => sum + share, 0), total);
            }
        }
    });
});