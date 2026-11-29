import { z } from "zod";
import { APPLICATION_STATUSES, BLOOD_GROUPS } from "./config";

const NAME_PATTERN = /^[A-Za-z][A-Za-z .'-]{1,39}$/;
const PHONE_PATTERN = /^\+?[0-9][0-9 ()-]{6,18}$/;
const STAFF_NUMBER_PATTERN = /^[A-Z]{1,3}\/\d{2}\/\d{4}$/;
const IMAGE_DATA_URL_PATTERN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

export const emailField = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const passwordField = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must include a letter")
  .regex(/\d/, "Password must include a number");

export const signUpSchema = z
  .object({
    fullName: z
      .string({ error: "Full name is required" })
      .trim()
      .min(3, "Full name must be at least 3 characters")
      .max(80, "Full name is too long")
      .regex(NAME_PATTERN, "Full name may contain letters, spaces, periods, apostrophes and hyphens"),
    email: emailField,
    password: passwordField,
    confirmPassword: z.string({ error: "Confirm your password" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(128),
});

export const resetRequestSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({
    token: z.string({ error: "Reset link is invalid" }).min(20).max(200),
    password: passwordField,
    confirmPassword: z.string({ error: "Confirm your password" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const applicationFields = {
  surname: z
    .string({ error: "Surname is required" })
    .trim()
    .max(40, "Surname is too long")
    .regex(NAME_PATTERN, "Surname may contain letters, spaces, periods, apostrophes and hyphens"),
  otherNames: z
    .string({ error: "Other names are required" })
    .trim()
    .max(60, "Other names are too long")
    .regex(NAME_PATTERN, "Other names may contain letters, spaces, periods, apostrophes and hyphens"),
  staffNumber: z
    .string({ error: "Staff number is required" })
    .trim()
    .toUpperCase()
    .regex(STAFF_NUMBER_PATTERN, "Staff number must follow PREFIX/YEAR/SERIAL, e.g. A/08/0089"),
  designation: z
    .string({ error: "Designation is required" })
    .trim()
    .min(2, "Designation is too short")
    .max(60, "Designation is too long"),
  departmentChoice: z.string({ error: "Select your department" }).trim().min(1, "Select your department").max(60),
  departmentOther: z.string().trim().max(60, "Department name is too long").optional(),
  bloodGroup: z.enum(BLOOD_GROUPS, { error: "Select a valid blood group" }),
  phone: z
    .string({ error: "Phone number is required" })
    .trim()
    .regex(PHONE_PATTERN, "Enter a valid phone number"),
  institutionalEmail: z
    .string({ error: "Institutional email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid institutional email")),
  photoDataUrl: z
    .string({ error: "Passport photograph is required" })
    .regex(IMAGE_DATA_URL_PATTERN, "Passport photograph must be a JPG or PNG image")
    .max(2_000_000, "Passport photograph is too large"),
  signatureDataUrl: z
    .string({ error: "Signature is required" })
    .regex(IMAGE_DATA_URL_PATTERN, "Signature must be a JPG or PNG image")
    .max(600_000, "Signature image is too large"),
};

export const applicationSubmitSchema = z.object(applicationFields);
export const applicationDraftSchema = z.object(applicationFields).partial();

export const saveEnvelopeSchema = z.object({
  mode: z.enum(["draft", "submit"]),
  values: z.record(z.string(), z.unknown()),
});

export const decisionIdSchema = z.object({
  applicationId: z.cuid("Invalid application id"),
});

export const decisionNoteSchema = z.object({
  applicationId: z.cuid("Invalid application id"),
  note: z
    .string({ error: "A note is required" })
    .trim()
    .min(10, "Please write at least 10 characters")
    .max(500, "Note is too long"),
});

export const adminListQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
  id: z.cuid().optional(),
});

export const verificationTokenSchema = z.uuid("Invalid token");

export function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}
