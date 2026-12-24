import { Link, Outlet } from "react-router";
import { useAuth } from "../auth/AuthContext";

export default function AppShell() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Link to="/groups" className="flex flex-1 items-center gap-2.5 text-lg font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">S</span>
            SplitLedger
          </Link>
          <Link to="/profile" aria-label="Profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 font-bold text-slate-800">
            {user?.name[0]?.toUpperCase()}
          </Link>
          <button onClick={logout} className="h-11 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}