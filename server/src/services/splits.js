import { splitEqual, splitExact, splitByBasisPoints, splitShares } from "./money.js";

export function computeOwed(splitType, totalPaise, participants) {
  if (!Array.isArray(participants) || participants.length === 0) {
    throw new TypeError("participants must be a non-empty array");
  }
  const ids = participants.map((p) => p?.userId);
  if (ids.some((id) => typeof id !== "string" || id === "")) {
    throw new TypeError("each participant needs a userId");
  }
  if (new Set(ids).size !== ids.length) {
    throw new TypeError("a participant is listed twice");
  }
  const values = participants.map((p) => p.value);

  let amounts;
  switch (splitType) {
    case "equal":      amounts = splitEqual(totalPaise, ids.length); break;
    case "exact":      amounts = splitExact(totalPaise, values); break;
    case "percentage": amounts = splitByBasisPoints(totalPaise, values); break;
    case "shares":     amounts = splitShares(totalPaise, values); break;
    default: throw new TypeError("splitType must be equal, exact, percentage or shares");
  }
  return ids.map((userId, i) => ({ userId, owedPaise: amounts[i] }));
}