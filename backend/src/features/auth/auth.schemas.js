import { z } from "zod";

const name = z.string().trim().min(1).max(80);
const username = z
  .string()
  .trim()
  .min(3)
  .max(120)
  .regex(/^[a-zA-Z0-9_.-]+$/);
const email = z.string().trim().toLowerCase().email().max(120);
const password = z.string().min(8).max(72);

export const registerInput = z.object({
  firstName: name,
  lastName: name,
  username,
  email,
  password,
});

export const loginInput = z.object({
  login: z.string().trim().min(1).max(120),
  password,
});
