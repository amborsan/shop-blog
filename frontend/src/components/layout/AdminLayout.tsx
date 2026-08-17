import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { adminNavigation } from "../../app/navigation";
import { AccountControls } from "../../features/auth/AccountControls";
import { ThemeToggle } from "../../features/theme/ThemeToggle";

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <div className="min-h-screen bg-base-200 text-base-content lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-base-300 bg-base-100 transition-transform duration-200 ${mobileOpen ? "visible translate-x-0" : "invisible -translate-x-full"} lg:sticky lg:top-0 lg:visible lg:h-screen lg:w-auto lg:translate-x-0`}>
        <div className="flex h-16 items-center justify-between border-b border-base-300 px-5">
          <Link to="/admin" className="text-lg font-bold tracking-tight" onClick={() => setMobileOpen(false)}>Shop Admin</Link>
          <div className="flex items-center gap-1">
            <Link to="/" className="btn btn-ghost btn-xs">View shop</Link>
            <button type="button" className="btn btn-ghost btn-square btn-sm lg:hidden" aria-label="Close admin navigation" onClick={() => setMobileOpen(false)}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </div>

        <nav id="admin-navigation" aria-label="Admin" className="max-h-[calc(100vh-12rem)] overflow-y-auto p-3 lg:max-h-[calc(100vh-4rem)]">
          {adminNavigation.map((section) => (
            <section key={section.label} className="mb-4">
              <h2 className="menu-title px-3 py-2 text-xs uppercase tracking-wider">{section.label}</h2>
              <ul className="menu gap-1 p-0">
                {section.items.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} activeProps={{ className: "menu-active font-semibold" }} activeOptions={{ exact: item.to === "/admin" }} onClick={() => setMobileOpen(false)}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <div className="absolute inset-x-0 bottom-0 border-t border-base-300 bg-base-100 p-3 lg:hidden"><AccountControls showAdmin={false} /></div>
      </aside>

      {mobileOpen ? <button type="button" aria-label="Close admin navigation overlay" className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} /> : null}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-base-300 bg-base-100/95 px-3 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-square btn-sm lg:hidden"
              aria-label="Open admin navigation"
              aria-expanded={mobileOpen}
              aria-controls="admin-navigation"
              onClick={() => setMobileOpen(true)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Management workspace</p>
              <p className="hidden truncate text-xs opacity-60 sm:block">Catalog, content, orders, and users</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden lg:block"><AccountControls showAdmin={false} /></div>
          </div>
        </header>

        <main className="p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
