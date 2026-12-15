const isPaise = (x) => Number.isSafeInteger(x) && x >= 0;

export function computeNetBalances(expenses) {
    if (!Array.isArray(expenses)) {
        throw new TypeError("expenses must be an array");
    }

    const balances = {};
    for (const expense of expenses) {
        // Validate the expense object before reading payer and participants.
        if (expense === null || typeof expense !== "object" || Array.isArray(expense)) {
            throw new TypeError("each expense must be an object");
        }

        const { payer, participants } = expense;
        if (typeof payer !== "string" || payer === "") {
            throw new TypeError("payer must be a non-empty string");
        }
        if (!Array.isArray(participants) || participants.length === 0) {
            throw new TypeError("participants must be a non-empty array");
        }
        for (const p of participants) {
            // A valid participant needs an ID and a safe, non-negative paise amount.
            if (p === null || typeof p !== "object" || Array.isArray(p)) {
                throw new TypeError("each participant must be an object");
            }
            if (typeof p.userId !== "string" || p.userId === "") {
                throw new TypeError("userId must be a non-empty string");
            }
            if (!isPaise(p.owedPaise)) {
                throw new TypeError("owedPaise must be a non-negative integer");
            }
        }

        const total = participants.reduce((acc, p) => acc + p.owedPaise, 0);
        if (!Number.isSafeInteger(total)) {
            throw new RangeError("expense total is too large");
        }

        balances[payer] = (balances[payer] ?? 0) + total;           // payer is owed
        for (const p of participants) {
            balances[p.userId] = (balances[p.userId] ?? 0) - p.owedPaise;  // participant owes
        }

        // Balances must remain safe integers while expenses and settlements are combined.
        if (!Object.values(balances).every((balance) => Number.isSafeInteger(balance))) {
            throw new RangeError("balance is too large");
        }
    }
    return balances;
}

export function simplifyDebts(balances) {
    // Validate the container before converting it into entries.
    if (balances === null || typeof balances !== "object" || Array.isArray(balances)) {
        throw new TypeError("balances must be an object");
    }

    const entries = Object.entries(balances);

    if (!entries.every(([, b]) => Number.isSafeInteger(b))) {
        throw new TypeError("balances must be integers");
    }
    if (entries.reduce((acc, [, b]) => acc + b, 0) !== 0) {
        throw new RangeError("balances must sum to 0");
    }

    const creditors = [];
    const debtors = [];
    for (const [userId, balance] of entries) {
        if (balance > 0) creditors.push({ userId, amount: balance });
        if (balance < 0) debtors.push({ userId, amount: -balance }); // stored as positive
    }

    // biggest first; ties by id so the output is deterministic
    const byAmount = (a, b) =>
        b.amount - a.amount ||
        (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0);
    creditors.sort(byAmount);
    debtors.sort(byAmount);

    const transactions = [];
    let i = 0, j = 0;
    while (i < creditors.length && j < debtors.length) {
        const amount = Math.min(creditors[i].amount, debtors[j].amount);
        transactions.push({ from: debtors[j].userId, to: creditors[i].userId, amount });
        creditors[i].amount -= amount;
        debtors[j].amount -= amount;
        if (creditors[i].amount === 0) i++;
        if (debtors[j].amount === 0) j++;
    }
    return transactions;
}