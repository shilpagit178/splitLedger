import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import type { Member } from "../api/types";
import { parseDecimal2 } from "../lib/money";
import { btnPrimary, input, label } from "./ui";

type SplitType = "equal" | "exact" | "percentage" | "shares";
const types: { key: SplitType; label: string; hint: string }[] = [
  { key: "equal", label: "Equally", hint: "" },
  { key: "exact", label: "Exact", hint: "₹" },
  { key: "percentage", label: "%", hint: "%" },
  { key: "shares", label: "Shares", hint: "shares" },
];

export default function AddExpenseDialog({ groupId, members, meId, onClose }: {
  groupId: string; members: Member[]; meId: string; onClose: () => void;
}) {
  const qc = useQueryClient();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payer, setPayer] = useState(meId);
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [included, setIncluded] = useState<Record<string, boolean>>(Object.fromEntries(members.map((m) => [m.id, true])));
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const hint = types.find((t) => t.key === splitType)!.hint;

  const save = useMutation({
    mutationFn: (body: unknown) => api(`/groups/${groupId}/expenses`, { method: "POST", body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses", groupId] });
      qc.invalidateQueries({ queryKey: ["balances", groupId] });
      onClose();
    },
    onError: (e) =>
      setError(e instanceof ApiError ? (e.issues?.map((i) => `${i.path}: ${i.message}`).join(", ") ?? e.message) : "Could not reach the server"),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const totalPaise = parseDecimal2(amount);
    if (totalPaise === null || totalPaise < 1) return setError("Enter a valid amount, like 450 or 450.50");
    const chosen = members.filter((m) => included[m.id]);
    if (chosen.length === 0) return setError("Pick at least one person to share with");

    const participants: { userId: string; value?: number }[] = [];
    for (const m of chosen) {
      if (splitType === "equal") { participants.push({ userId: m.id }); continue; }
      const raw = values[m.id] ?? "";
      const v = splitType === "shares" ? (/^\d+$/.test(raw) ? Number(raw) : null) : parseDecimal2(raw);
      if (v === null) return setError(`Enter a valid number for ${m.name}`);
      participants.push({ userId: m.id, value: v });
    }
    save.mutate({ description, totalPaise, payer, splitType, participants });
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-100 sm:bg-slate-900/40 sm:p-8">
      <div className="mx-auto max-w-lg bg-slate-100 sm:rounded-2xl">
        <div className="flex items-center border-b border-slate-200 bg-white px-5 py-3 sm:rounded-t-2xl">
          <h2 className="flex-1 text-lg font-bold">Add expense</h2>
          <button onClick={onClose} aria-label="Close" className="h-11 w-11 text-2xl">✕</button>
        </div>
        <form onSubmit={onSubmit} className="flex flex-col gap-4 p-4">
          <div>
            <label htmlFor="desc" className={label}>Description</label>
            <input id="desc" className={input} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={140} required />
          </div>
          <div>
            <label htmlFor="amt" className={label}>Amount (₹)</label>
            <input id="amt" inputMode="decimal" placeholder="450.00" className={input} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="payer" className={label}>Paid by</label>
            <select id="payer" className={input} value={payer} onChange={(e) => setPayer(e.target.value)}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.id === meId ? "You" : m.name}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Split</span>
            <div role="group" aria-label="Split type" className="flex gap-1 rounded-xl bg-slate-200 p-1">
              {types.map((t) => (
                <button type="button" key={t.key} aria-pressed={splitType === t.key} onClick={() => setSplitType(t.key)}
                  className={`h-11 flex-1 rounded-lg text-sm font-semibold ${splitType === t.key ? "bg-white text-slate-900" : "text-slate-700"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-white shadow-sm">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 border-t border-slate-200 p-3 first:border-t-0">
                <input type="checkbox" id={`inc-${m.id}`} className="h-5 w-5" checked={!!included[m.id]}
                  onChange={(e) => setIncluded({ ...included, [m.id]: e.target.checked })} />
                <label htmlFor={`inc-${m.id}`} className="flex-1">{m.id === meId ? "You" : m.name}</label>
                {splitType !== "equal" && included[m.id] && (
                  <input aria-label={`${m.name} ${hint}`} inputMode="decimal" placeholder={hint} className={`${input} !w-24 text-center`}
                    value={values[m.id] ?? ""} onChange={(e) => setValues({ ...values, [m.id]: e.target.value })} />
                )}
              </div>
            ))}
          </div>
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          <button type="submit" disabled={save.isPending} className={btnPrimary}>{save.isPending ? "Saving…" : "Save expense"}</button>
        </form>
      </div>
    </div>
  );
}