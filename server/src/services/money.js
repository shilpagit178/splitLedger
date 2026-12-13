function validateTotalPaise(totalPaise) {
    if (!Number.isInteger(totalPaise) || totalPaise < 0) {
        throw new TypeError("totalPaise must be a non-negative integer");
    }
}

// distributeByWeights holds the largest-remainder logic used by percentage and weighted splits
function distributeByWeights(totalPaise, weights) {
    const sumOfWeights = weights.reduce((acc, weight) => acc + weight, 0);

    // everything is scaled by sumOfWeights, so no floats are introduced
    const scaled = weights.map((weight) => totalPaise * weight);
    const shares = scaled.map((x) => Math.floor(x / sumOfWeights));
    const remainder = totalPaise - shares.reduce((acc, share) => acc + share, 0);

    // biggest fractional part first; ties go to the earlier person
    const order = scaled
        .map((x, i) => ({ i, frac: x % sumOfWeights }))
        .sort((a, b) => b.frac - a.frac || a.i - b.i);

    for (let k = 0; k < remainder; k++) {
        shares[order[k].i] += 1;
    }

    return shares;
}

// splitEqual gives everyone the same integer share, with any remainder distributed to the first few people
export function splitEqual(totalPaise, n) {
    validateTotalPaise(totalPaise);
    if (!Number.isInteger(n) || n < 1) {
        throw new TypeError("n must be an integer >= 1");
    }

    const share = Math.floor(totalPaise / n);
    const remainder = totalPaise % n;
    const shares = Array(n).fill(share);

    for (let i = 0; i < remainder; i++) {
        shares[i] += 1;
    }

    return shares;
}

// splitExact checks whether supplied amounts are correct
export function splitExact(totalPaise, amounts) {
    validateTotalPaise(totalPaise);
    if (!Array.isArray(amounts)) {
        throw new TypeError("amounts must be an array");
    }
    if (amounts.length === 0) {
        throw new TypeError("amounts cannot be empty");
    }
    if (!amounts.every((a) => Number.isInteger(a) && a >= 0)) {
        throw new TypeError("all amounts must be non-negative integers");
    }
    const sum = amounts.reduce((acc, val) => acc + val, 0);
    if (sum !== totalPaise) {
        throw new RangeError("amounts must sum to the total");
    }
    return [...amounts];
}

//splitByBasisPoints divides an amount using basis points (1/100 of a percent)
export function splitByBasisPoints(totalPaise, basisPoints) {
    validateTotalPaise(totalPaise);
    if (!Array.isArray(basisPoints) || basisPoints.length === 0) {
        throw new TypeError("basisPoints must be a non-empty array");
    }
    if (!basisPoints.every((bp) => Number.isInteger(bp) && bp >= 0)) {
        throw new TypeError("all basis points must be non-negative integers");
    }
    if (basisPoints.reduce((acc, bp) => acc + bp, 0) !== 10000) {
        throw new RangeError("basis points must sum to 10000");
    }
    return distributeByWeights(totalPaise, basisPoints);
}

//splitShares divides an amount using arbitrary integer weights
export function splitShares(totalPaise, shares) {
    validateTotalPaise(totalPaise);

    if (!Array.isArray(shares) || shares.length === 0) {
        throw new TypeError("shares must be a non-empty array");
    }
    if (!shares.every((s) => Number.isInteger(s) && s >= 0)) {
        throw new TypeError("all shares must be non-negative integers");
    }
    const sum = shares.reduce((acc, val) => acc + val, 0);
    if (sum === 0) {
        throw new RangeError("shares must sum to a positive value");
    }
    return distributeByWeights(totalPaise, shares);
}