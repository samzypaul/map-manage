import { z } from "zod";

/**
 * Password policy shared by the server actions and the forms:
 * at least 8 characters, one capital letter and one special character.
 */
export const PASSWORD_MIN = 8;

export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters, with a capital letter and a special character.`;

/** Returns the first rule the password breaks, or null if it is valid. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (!/[A-Z]/.test(pw)) return "Include at least one capital letter.";
  if (!/[^A-Za-z0-9\s]/.test(pw)) return "Include at least one special character (e.g. ! @ # $ %).";
  return null;
}

export const strongPassword = z.string().superRefine((pw, ctx) => {
  const problem = passwordProblem(pw);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
