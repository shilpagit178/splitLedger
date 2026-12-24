export type User = { id: string; name: string; email: string };
export type Group = { id: string; name: string; members: string[]; inviteCode: string; createdAt: string };
export type Member = { id: string; name: string; guest?: boolean };
export type GroupDetail = { id: string; name: string; members: Member[]; inviteCode: string; createdBy: string; createdAt: string };
export type Expense = {
  id: string; payer: string; description: string; totalPaise: number; splitType: string; createdAt: string;
  participants: { userId: string; owedPaise: number }[];
};
export type Balances = {
  balances: Record<string, number>;
  settlements: { from: string; to: string; amount: number }[];
  people: Record<string, string>;
};