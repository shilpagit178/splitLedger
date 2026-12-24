import { useAuth } from "../auth/AuthContext";
import { btnSecondary, card } from "../components/ui";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">Profile</h1>
      <div className={`${card} flex items-center gap-4 p-5`}>
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800">
          {user?.name[0]?.toUpperCase()}
        </span>
        <div>
          <p className="text-lg font-semibold">{user?.name}</p>
          <p className="text-slate-600">{user?.email}</p>
        </div>
      </div>
      <button onClick={logout} className={btnSecondary}>Log out</button>
    </div>
  );
}