import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must contain at least eight characters.")
    .max(128, "Password is too long."),
});

export type SignInInput = z.infer<typeof signInSchema>;
