import { NavLink, Outlet } from "react-router-dom";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "block rounded px-3 py-2 text-sm",
    isActive
      ? "bg-stone-200 font-medium text-stone-900"
      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
  ].join(" ");

export function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-56 shrink-0 border-r border-stone-200 bg-white px-3 py-6">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wide text-stone-500">
          Internal
        </p>
        <nav className="space-y-1">
          <NavLink to="/dictionary-sense-generated-examples" className={navLinkClass}>
            Generated learner examples
          </NavLink>
          <NavLink to="/corpus-sense-estimated-counts" className={navLinkClass}>
            Sense estimated counts
          </NavLink>
          <NavLink to="/raw-frequencies" className={navLinkClass}>
            Raw frequencies
          </NavLink>
        </nav>
      </aside>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 py-4">
        <Outlet />
      </main>
    </div>
  );
}
