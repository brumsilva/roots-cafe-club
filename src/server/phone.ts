import { z } from "zod";

/** Irish local numbers (08…) and international numbers (+…) become one E.164 form. */
export const phoneSchema = z.string().trim().transform((value) => {
  const digits = value.replace(/\D/g, "");
  if (value.trim().startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("353")) return `+${digits}`;
  if (digits.startsWith("0")) return `+353${digits.slice(1)}`;
  return `+${digits}`;
}).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "phone"));

export const genderSchema = z.enum(["female", "male", "non_binary", "prefer_not_to_say", "self_described"]);
