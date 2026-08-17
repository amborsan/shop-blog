import { z } from "zod";

const nameSchema = z.string().trim().min(1).max(80);
const legacyNameSchema = z.string().trim().max(80);
const passwordSchema = z.string().min(8).max(72);

export const sessionUserSchema = z.object({
  id: z.number().int().positive(),
  username: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(120),
  firstName: legacyNameSchema,
  lastName: legacyNameSchema,
  groupId: z.number().int().positive(),
  groupName: z.string().trim().min(1),
}).strict();

const csrfTokenSchema = z.string().trim().min(1);

const guestSessionSchema = z.object({
  authenticated: z.literal(false),
  user: z.null(),
  csrfToken: csrfTokenSchema,
}).strict();

const authenticatedSessionSchema = z.object({
  authenticated: z.literal(true),
  user: sessionUserSchema,
  csrfToken: csrfTokenSchema,
}).strict();

export const sessionSchema = z.discriminatedUnion("authenticated", [
  guestSessionSchema,
  authenticatedSessionSchema,
]);

export const sessionResponseSchema = z.object({
  data: sessionSchema,
}).strict();

export const loginInputSchema = z.object({
  login: z.string().trim().min(1).max(120),
  password: passwordSchema,
}).strict();

export const registerInputSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  username: z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9_.-]+$/),
  email: z.string().trim().toLowerCase().email().max(120),
  password: passwordSchema,
}).strict();

export type SessionUser = z.infer<typeof sessionUserSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type RegisterInput = z.infer<typeof registerInputSchema>;
