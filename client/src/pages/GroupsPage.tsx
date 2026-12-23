import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import type { Group } from "../api/types";
import { btnPrimary, btnSecondary, card, input, label } from "../components/ui";

type Panel = "new" | "join" | null;

export default function GroupsPage() {
  const qc = useQueryClient();
  const [panel, setPanel] = useState<Panel>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: () => api<{ groups: Group[] }>("/groups").then((r) => r.groups),
  });

  const submit = useMutation({
    mutationFn: (p: { kind: "new" | "join"; value: string }) =>
      p.kind === "new"
        ? api<{ group: Group }>("/groups", { method: "POST", body: { name: p.value } })
        : api<{ group: Group }>("/groups/join", { method: "POST", body: { inviteCode: p.value } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["groups"] });
      setPanel(null);
      setText("");
      setError(null);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not reach the server"),
  });

  function toggle(p: Panel) {
    setPanel(p === panel ? null : p);
    setText("");
    setError(null);
  }
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (panel) submit.mutate({ kind: panel, value: text });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-2xl font-bold">Your groups</h1>
        <button onClick={() => toggle("join")} className={`${btnSecondary} h-11`}>Join with code</button>
        <button onClick={() => toggle("new")} className={`${btnPrimary} h-11`}>+ New group</button>
      </div>

      {panel && (
        <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3 p-4`}>
          <label htmlFor="panel-input" className={label}>{panel === "new" ? "Group name" : "Invite code"}</label>
          <input id="panel-input" className={input} value={text} onChange={(e) => setText(e.target.value)} required />
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          <button type="submit" disabled={submit.isPending} className={btnPrimary}>
            {submit.isPending ? "Please wait…" : panel === "new" ? "Create group" : "Join group"}
          </button>
        </form>
      )}

      {groups.isPending && <p className="text-slate-600">Loading your groups… the first load can take up to a minute.</p>}
      {groups.isError && <p role="alert" className="text-rose-700">Could not load groups. Try again in a moment.</p>}
      {groups.data?.length === 0 && (
        <p className={`${card} p-6 text-slate-600`}>No groups yet. Create one, or join with an invite code.</p>
      )}
      {groups.data?.map((g) => (
        <Link key={g.id} to={`/groups/${g.id}`} className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800">
            {g.name[0]?.toUpperCase()}
          </span>
          <span className="flex-1">
            <span className="block font-semibold">{g.name}</span>
            <span className="block text-sm text-slate-600">{g.members.length} members</span>
          </span>
          <span aria-hidden="true" className="text-xl text-slate-500">›</span>
        </Link>
      ))}
    </div>
  );
}