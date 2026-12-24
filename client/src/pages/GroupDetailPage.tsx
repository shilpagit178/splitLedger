import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Balances, Expense, GroupDetail } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { formatPaise } from "../lib/money";
import { btnPrimary, btnSecondary, card, input } from "../components/ui";
import AddExpenseDialog from "../components/AddExpenseDialog";

type Tab = "expenses" | "balances" | "people";
const tabs: { key: Tab; label: string }[] = [
  { key: "expenses", label: "Expenses" },
  { key: "balances", label: "Balances" },
  { key: "people", label: "People" },
];

export default function GroupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("expenses");
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [guestName, setGuestName] = useState("");
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: (expenseId: string) => api(`/groups/${id}/expenses/${expenseId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses", id] });
      qc.invalidateQueries({ queryKey: ["balances", id] });
    },
  });
  const delGroup = useMutation({
    mutationFn: () => api(`/groups/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["groups"] });
      navigate("/groups", { replace: true });
    },
  });
  const settle = useMutation({
    mutationFn: (s: { from: string; to: string; amount: number }) =>
      api(`/groups/${id}/expenses`, {
        method: "POST",
        body: {
          description: "Settlement",
          totalPaise: s.amount,
          payer: s.from,
          splitType: "exact",
          participants: [{ userId: s.to, value: s.amount }],
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses", id] });
      qc.invalidateQueries({ queryKey: ["balances", id] });
    },
  });
  const addGuest = useMutation({
    mutationFn: (name: string) => api(`/groups/${id}/guests`, { method: "POST", body: { name } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["group", id] });
      setGuestName("");
    },
  });

  const group = useQuery({
    queryKey: ["group", id],
    queryFn: () => api<{ group: GroupDetail }>(`/groups/${id}`).then((r) => r.group),
  });
  const expenses = useQuery({
    queryKey: ["expenses", id],
    queryFn: () => api<{ expenses: Expense[] }>(`/groups/${id}/expenses`).then((r) => r.expenses),
  });
  const balances = useQuery({
    queryKey: ["balances", id],
    queryFn: () => api<Balances>(`/groups/${id}/balances`),
  });

  if (group.isPending) return <p className="text-slate-600">Loading…</p>;
  if (group.isError || !group.data) return <p role="alert" className="text-rose-700">Group not found.</p>;

  const g = group.data;
  const names = Object.fromEntries(g.members.map((m) => [m.id, m.name]));
  const who = (uid: string) => (uid === user?.id ? "You" : names[uid] ?? "Someone");
  const mine = balances.data?.balances[user?.id ?? ""] ?? 0;
  const nm = (uid: string) => names[uid] ?? "Someone";
  const lines = balances.data?.settlements.map((s) => `${nm(s.from)} pays ${nm(s.to)} ${formatPaise(s.amount)}`) ?? [];
  const summary = `${g.name} - settle up\n${lines.length ? lines.join("\n") : "All settled up!"}`;
  
  function myPart(e: Expense) {
    const share = e.participants.find((p) => p.userId === user?.id)?.owedPaise ?? 0;
    if (e.payer === user?.id) {
      const lent = e.totalPaise - share;
      return lent > 0 ? { label: "you lent", amount: lent, tone: "text-emerald-700" } : null;
    }
    return share > 0 ? { label: "you owe", amount: share, tone: "text-rose-700" } : null;
  }

  async function copyCode() {
    await navigator.clipboard.writeText(g.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link to="/groups" aria-label="Back to groups" className="flex h-11 w-11 items-center justify-center rounded-lg text-2xl hover:bg-slate-200">‹</Link>
        <h1 className="flex-1 text-2xl font-bold">{g.name}</h1>
        <button onClick={() => setAdding(true)} className={`${btnPrimary} h-11`}>+ Add expense</button>
      </div>

      <div className={`${card} p-5`}>
        <p className="text-sm text-slate-600">{mine > 0 ? "You are owed" : mine < 0 ? "You owe" : "You are all settled up"}</p>
        <p className={`text-4xl font-bold tabular-nums ${mine > 0 ? "text-emerald-700" : mine < 0 ? "text-rose-700" : "text-slate-900"}`}>
          {formatPaise(Math.abs(mine))}
        </p>
      </div>

      <div role="tablist" className="flex gap-1 rounded-xl bg-slate-200 p-1">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`h-11 flex-1 rounded-lg text-sm font-semibold ${tab === t.key ? "bg-white text-slate-900" : "text-slate-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "expenses" && (
        <div className={card}>
          {expenses.isPending && <p className="p-4 text-slate-600">Loading…</p>}
          {expenses.data?.length === 0 && <p className="p-4 text-slate-600">No expenses yet.</p>}
          {expenses.data?.map((e) => {
            const part = myPart(e);
            return (
              <div key={e.id} className="flex items-center justify-between gap-3 border-t border-slate-200 p-4 first:border-t-0">
                <div className="min-w-0">
                  <p className="font-semibold">{e.description}</p>
                  <p className="text-sm text-slate-600">
                    {who(e.payer)} paid <span className="tabular-nums">{formatPaise(e.totalPaise)}</span> · {new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {part && (
                    <div className="text-right">
                      <p className="text-xs text-slate-600">{part.label}</p>
                      <p className={`font-bold tabular-nums ${part.tone}`}>{formatPaise(part.amount)}</p>
                    </div>
                  )}
                  {(e.payer === user?.id || g.createdBy === user?.id) && (
                    <button
                      onClick={() => { if (window.confirm(`Delete "${e.description}"?`)) del.mutate(e.id); }}
                      disabled={del.isPending}
                      aria-label={`Delete ${e.description}`}
                      className="h-11 rounded-lg px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "balances" && (
        <div className={`${card} p-4`}>
          <h2 className="mb-2 font-semibold">Settle up</h2>
          {balances.data?.settlements.length === 0 && <p className="text-slate-600">Everyone is settled up.</p>}
          {balances.data?.settlements.map((s, i) => (
            <div key={i} className="flex items-center gap-3 border-t border-slate-200 py-3 first:border-t-0">
              <p className="flex-1">
                {who(s.from)} {s.from === user?.id ? "pay" : "pays"} {who(s.to)} <b className="block tabular-nums">{formatPaise(s.amount)}</b>
              </p>
              {(s.from === user?.id || s.to === user?.id) && (
                <button onClick={() => settle.mutate(s)} disabled={settle.isPending} className={`${btnSecondary} h-11 px-3 text-sm`}>
                  Mark as paid
                </button>
              )}
            </div>
          ))}
          <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noreferrer"
            className={`${btnPrimary} mt-3 flex items-center justify-center`}>
            Share on WhatsApp
          </a>
        </div>
      )}

      {tab === "people" && (
        <>
          <div className={`${card} p-4`}>
            <h2 className="font-semibold">Invite friends</h2>
            <p className="mb-3 text-sm text-slate-600">Anyone with this code can join the group.</p>
            <div className="flex gap-2">
              <code className="flex h-12 flex-1 items-center justify-center rounded-lg border border-dashed border-slate-400 text-lg font-semibold tracking-wider">{g.inviteCode}</code>
              <button onClick={copyCode} className={`${btnSecondary} px-4`}>{copied ? "Copied" : "Copy"}</button>
            </div>
          </div>
          <div className={card}>
            <h2 className="p-4 pb-1 font-semibold">People ({g.members.length})</h2>
            {g.members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 border-t border-slate-200 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800">{m.name[0]?.toUpperCase()}</span>
                <span className="flex-1">{m.id === user?.id ? `${m.name} (you)` : m.name}</span>
                {m.id === g.createdBy && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Creator</span>}
                {m.guest && <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">Guest</span>}
              </div>
            ))}
          </div>
          {g.createdBy === user?.id && (
            <form onSubmit={(e) => { e.preventDefault(); addGuest.mutate(guestName); }} className={`${card} flex flex-col gap-3 p-4`}>
              <label htmlFor="guest" className="font-semibold">Add a person without an account</label>
              <div className="flex gap-2">
                <input id="guest" className={input} value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="e.g. Rahul" maxLength={60} required />
                <button type="submit" disabled={addGuest.isPending} className={`${btnPrimary} px-5`}>Add</button>
              </div>
              {addGuest.isError && <p role="alert" className="text-sm font-medium text-rose-700">Could not add. Try again.</p>}
            </form>
          )}
          {g.createdBy === user?.id && (
            <button
              onClick={() => { if (window.confirm(`Delete "${g.name}" and all its expenses? This cannot be undone.`)) delGroup.mutate(); }}
              className="h-12 rounded-xl border border-rose-700 bg-white font-semibold text-rose-700"
            >
              Delete group
            </button>
          )}
        </>
      )}
      {adding && <AddExpenseDialog groupId={g.id} members={g.members} meId={user!.id} onClose={() => setAdding(false)} />}
    </div>
  );
}