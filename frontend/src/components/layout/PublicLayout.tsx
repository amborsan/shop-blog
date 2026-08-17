import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { publicNavigation } from "../../app/navigation";
import { AccountControls } from "../../features/auth/AccountControls";
import { CartBadge } from "../../features/cart/CartBadge";
import { ThemeToggle } from "../../features/theme/ThemeToggle";

interface PublicLayoutProps {
  children: ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-base-200 text-base-content">
      <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/95 backdrop-blur">
        <div className="navbar mx-auto max-w-7xl gap-2 px-3 sm:px-4">
          <div className="navbar-start min-w-0">
            <Link to="/" className="btn btn-ghost truncate px-2 text-base font-bold tracking-tight sm:text-lg">Shop &amp; Stories</Link>
          </div>

          <nav aria-label="Main" className="navbar-center hidden lg:flex">
            <ul className="menu menu-horizontal gap-1 px-1">
              {publicNavigation.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} activeProps={{ className: "menu-active font-semibold" }} activeOptions={{ exact: item.to === "/" }}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="navbar-end gap-1">
            <ThemeToggle />
            <div className="hidden items-center gap-2 lg:flex">
              <AccountControls />
              <Link to="/cart" className="btn btn-primary btn-sm"><CartBadge /></Link>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-square btn-sm lg:hidden"
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-navigation"
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              )}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <nav id="public-mobile-navigation" aria-label="Main mobile" className="border-t border-base-300 bg-base-100 p-4 lg:hidden">
            <ul className="menu gap-1 p-0">
              {publicNavigation.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} activeProps={{ className: "menu-active font-semibold" }} activeOptions={{ exact: item.to === "/" }} onClick={() => setMobileOpen(false)}>{item.label}</Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-3 border-t border-base-300 pt-4">
              <AccountControls />
              <Link to="/cart" className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)}><CartBadge /></Link>
            </div>
          </nav>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <footer className="border-t border-base-300 bg-base-100">
        <div className="footer mx-auto max-w-7xl p-8 text-base-content">
          <aside>
            <p className="font-semibold">Shop &amp; Stories</p>
            <p className="max-w-sm text-sm opacity-70">Products worth discovering and practical stories from the shop.</p>
          </aside>
          <nav>
            <h2 className="footer-title">Explore</h2>
            <Link to="/shop" search={{ page: 1, limit: 12 }} className="link-hover link">Shop</Link>
            <Link to="/blog" search={{ page: 1, limit: 10 }} className="link-hover link">Blog</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
