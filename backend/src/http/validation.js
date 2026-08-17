import { AppError } from "./errors.js";

export function parseInput(schema, value) {
  const result = schema.safeParse(value);

  if (result.success) {
    return result.data;
  }

  const fieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "form";
    fieldErrors[field] ??= issue.message;
  }

  throw new AppError({
    status: 400,
    code: "VALIDATION_ERROR",
    message: "Validation failed",
    fieldErrors,
  });
}
