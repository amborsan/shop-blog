export class AppError extends Error {
  constructor({ status, code, message, fieldErrors } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;

    if (fieldErrors) {
      this.fieldErrors = fieldErrors;
    }
  }
}
