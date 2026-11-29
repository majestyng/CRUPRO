export const BASE_PATH = "/idcard";

export const ADMIN_EMAILS = ["majolat2000@gmail.com", "folafeye@gmail.com"] as const;

export const APPLICATION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "CHANGES_REQUESTED",
  "APPROVED",
  "REJECTED",
  "REVOKED",
] as const;

export const EDITABLE_STATUSES = ["DRAFT", "CHANGES_REQUESTED"] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const DEPARTMENT_GROUPS = [
  {
    label: "Administrative / Non-Academic Units",
    options: ["VC Office", "Registry", "Bursary", "Library", "Security"],
  },
  {
    label: "Academic Departments",
    options: [
      "English",
      "Acc & Finance",
      "Social Sciences",
      "Economics",
      "Pol Science & Int.",
      "Biological Sci",
      "Phys & Earth Sci",
      "Mass Comm",
      "Admin & Mgt",
      "Comp & Math",
    ],
  },
] as const;

export const DEPARTMENT_OPTIONS: readonly string[] = DEPARTMENT_GROUPS.flatMap((g) => g.options);

export const OTHER_DEPARTMENT = "OTHER";

export function isAdminEmail(email: string): boolean {
  return (ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export function getAppUrl(): string {
  return (process.env.APP_URL ?? "https://crawfordpro.com.ng").replace(/\/$/, "");
}

export function verificationUrl(token: string): string {
  return `${getAppUrl()}${BASE_PATH}/verify/${token}`;
}
