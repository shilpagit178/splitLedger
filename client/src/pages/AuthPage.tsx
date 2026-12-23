import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { ApiError, wakeServer } from "../api/client";
import { btnPrimary, card, input, label } from "../components/ui";

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { user, login, signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  useEffect(() => { wakeServer(); }, []);
  if (user) return <Navigate to="/groups" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isLogin) await login(email, password);
      else await signup(name, email, password);
      navigate("/groups", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.issues?.map((i) => `${i.path}: ${i.message}`).join(", ") ?? err.message);
      } else {
        setError("Could not reach the server");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-6 py-12 text-slate-900">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div className="flex items-center gap-2.5 text-xl font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">S</span>
          SplitLedger
        </div>
        <div>
          <h1 className="mt-4 text-3xl font-bold leading-tight">Split bills, not friendships</h1>
          <p className="mt-2 text-slate-600">
            Add shared expenses, see who owes whom, and settle up with the fewest payments.
          </p>
        </div>
        <form onSubmit={onSubmit} className={`${card} flex flex-col gap-4 p-5`}>
          {!isLogin && (
            <div>
              <label htmlFor="name" className={label}>Name</label>
              <input id="name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </div>
          )}
          <div>
            <label htmlFor="email" className={label}>Email</label>
            <input id="email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="password" className={label}>Password</label>
            <input id="password" type="password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isLogin ? "current-password" : "new-password"} minLength={isLogin ? undefined : 8} required />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? "Please wait…" : isLogin ? "Log in" : "Create account"}
          </button>
        </form>
        <p className="text-center text-slate-600">
          {isLogin ? "No account? " : "Already have an account? "}
          <Link to={isLogin ? "/signup" : "/login"} className="font-semibold text-emerald-700">
            {isLogin ? "Sign up" : "Log in"}
          </Link>
        </p>
        <p className="text-center text-sm text-slate-600">
          The first load can take up to a minute while the free server wakes up.
        </p>
      </div>
    </div>
  );
}