import axios from "axios";

export interface AppError {
  message: string;
  status?: number;
}

const fallbackMessage = "Something went wrong. Please try again.";

export function toAppError(error: unknown): AppError {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const responseMessage = error.response?.data?.message;

    return {
      message:
        typeof responseMessage === "string" && responseMessage.trim()
          ? responseMessage
          : error.message || fallbackMessage,
      ...(error.response?.status === undefined
        ? {}
        : { status: error.response.status }),
    };
  }

  if (error instanceof Error && error.message.trim()) {
    return { message: error.message };
  }

  return { message: fallbackMessage };
}
