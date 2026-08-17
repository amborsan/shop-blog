import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";

import { toAppError } from "../../lib/api/errors";
import { safeLoginRedirect } from "./auth.navigation";
import { authKeys, useLogin } from "./auth.queries";
import { loginInputSchema } from "./auth.schemas";

type LoginField = "login" | "password";
type LoginErrors = Partial<Record<LoginField, string>>;

export function LoginPage({ redirect }: { redirect?: string }) {
  const loginMutation = useLogin();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitError, setSubmitError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || loginMutation.isPending) return;

    const form = new FormData(event.currentTarget);
    const result = loginInputSchema.safeParse({
      login: form.get("login"),
      password: form.get("password"),
    });

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setErrors({
        login: fieldErrors.login?.[0],
        password: fieldErrors.password?.[0],
      });
      setSubmitError(undefined);
      return;
    }

    setErrors({});
    setSubmitError(undefined);
    setSubmitting(true);
    try {
      await loginMutation.mutateAsync(result.data);
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
      await navigate({ to: safeLoginRedirect(redirect) });
    } catch (error) {
      setSubmitError(toAppError(error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const pending = submitting || loginMutation.isPending;

  return (
    <section className="mx-auto max-w-md">
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Account</p>
          <h1 className="card-title text-3xl">Sign in</h1>
          <p className="text-sm opacity-70">Use your username or email address to continue.</p>

          {submitError ? <div role="alert" className="alert alert-error"><span>{submitError}</span></div> : null}

          <form className="space-y-4" noValidate onSubmit={(event) => void handleSubmit(event)}>
            <fieldset className="fieldset">
              <label className="fieldset-label" htmlFor="login">Login</label>
              <input
                className="input w-full"
                id="login"
                name="login"
                autoComplete="username"
                aria-invalid={Boolean(errors.login)}
                aria-describedby={errors.login ? "login-error" : undefined}
              />
              {errors.login ? <p id="login-error" className="text-error text-sm">Login is required</p> : null}
            </fieldset>

            <fieldset className="fieldset">
              <label className="fieldset-label" htmlFor="password">Password</label>
              <input
                className="input w-full"
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
              />
              {errors.password ? <p id="password-error" className="text-error text-sm">Password must contain at least 8 characters</p> : null}
            </fieldset>

            <button type="submit" className="btn btn-primary w-full" disabled={pending}>
              {pending ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
              {pending ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-center text-sm">
            New here? <Link to="/register" className="link link-primary">Create account</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
