import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

import { toAppError } from "../../lib/api/errors";
import { authKeys, useRegister } from "./auth.queries";
import { registerInputSchema } from "./auth.schemas";

const registerFormSchema = registerInputSchema.extend({
  confirmPassword: z.string(),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords must match",
  path: ["confirmPassword"],
});

type RegisterField = "firstName" | "lastName" | "username" | "email" | "password" | "confirmPassword";
type RegisterErrors = Partial<Record<RegisterField, string>>;

const fields: Array<{
  name: RegisterField;
  label: string;
  type?: string;
  autoComplete: string;
}> = [
  { name: "firstName", label: "First name", autoComplete: "given-name" },
  { name: "lastName", label: "Last name", autoComplete: "family-name" },
  { name: "username", label: "Username", autoComplete: "username" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "password", label: "Password", type: "password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm password", type: "password", autoComplete: "new-password" },
];

export function RegisterPage() {
  const registerMutation = useRegister();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitError, setSubmitError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || registerMutation.isPending) return;

    const form = new FormData(event.currentTarget);
    const result = registerFormSchema.safeParse(Object.fromEntries(form));

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(
        Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
      ));
      setSubmitError(undefined);
      return;
    }

    const input = {
      firstName: result.data.firstName,
      lastName: result.data.lastName,
      username: result.data.username,
      email: result.data.email,
      password: result.data.password,
    };
    setErrors({});
    setSubmitError(undefined);
    setSubmitting(true);
    try {
      await registerMutation.mutateAsync(input);
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
      await navigate({ to: "/" });
    } catch (error) {
      setSubmitError(toAppError(error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const pending = submitting || registerMutation.isPending;

  return (
    <section className="mx-auto max-w-2xl">
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Account</p>
          <h1 className="card-title text-3xl">Create account</h1>
          <p className="text-sm opacity-70">Create a customer account to manage your orders.</p>

          {submitError ? <div role="alert" className="alert alert-error"><span>{submitError}</span></div> : null}

          <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={(event) => void handleSubmit(event)}>
            {fields.map((field) => (
              <fieldset className={`fieldset ${field.name === "password" || field.name === "confirmPassword" ? "" : "sm:col-span-1"}`} key={field.name}>
                <label className="fieldset-label" htmlFor={field.name}>{field.label}</label>
                <input
                  className="input w-full"
                  id={field.name}
                  name={field.name}
                  type={field.type ?? "text"}
                  autoComplete={field.autoComplete}
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={errors[field.name] ? `${field.name}-error` : undefined}
                />
                {errors[field.name] ? <p id={`${field.name}-error`} className="text-error text-sm">{field.name === "confirmPassword" ? "Passwords must match" : errors[field.name]}</p> : null}
              </fieldset>
            ))}

            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary w-full" disabled={pending}>
                {pending ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                {pending ? "Creating account…" : "Create account"}
              </button>
            </div>
          </form>

          <p className="text-center text-sm">
            Already registered? <Link to="/login" search={{}} className="link link-primary">Sign in</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
