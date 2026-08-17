import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { toAppError } from "../../lib/api/errors";
import { isAdminGroup } from "./auth.navigation";
import { useLogout, useSession } from "./auth.queries";

export function AccountControls({ showAdmin = true }: { showAdmin?: boolean }) {
  const sessionQuery = useSession();
  const logoutMutation = useLogout();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [logoutError, setLogoutError] = useState<string>();
  const session = sessionQuery.data;

  if (!session?.authenticated) {
    return (
      <div className="flex items-center gap-1 sm:gap-2">
        <Link to="/login" search={{}} className="btn btn-ghost btn-sm">Sign in</Link>
        <Link to="/register" className="btn btn-outline btn-sm">Create account</Link>
      </div>
    );
  }

  const pending = submitting || logoutMutation.isPending;

  async function handleLogout() {
    if (pending) return;
    setLogoutError(undefined);
    setSubmitting(true);
    try {
      await logoutMutation.mutateAsync();
      await navigate({ to: "/" });
    } catch (error) {
      setLogoutError(toAppError(error).message);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
      <span className="px-1 text-sm font-semibold">
        {session.user.firstName || session.user.username}
      </span>
      <Link to="/orders" className="btn btn-ghost btn-sm">Orders</Link>
      {showAdmin && isAdminGroup(session.user.groupName) ? (
        <Link to="/admin" className="btn btn-ghost btn-sm">Admin</Link>
      ) : null}
      <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => void handleLogout()}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {logoutError ? <span role="alert" className="text-error text-sm">{logoutError}</span> : null}
    </div>
  );
}
