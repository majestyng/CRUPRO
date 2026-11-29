import { DEPARTMENT_OPTIONS, OTHER_DEPARTMENT } from "./config";

export type DepartmentResult = { ok: true; value: string } | { ok: false; error: string };

export function resolveDepartment(choice: string, other: string | undefined): DepartmentResult {
  if (choice === OTHER_DEPARTMENT) {
    const typed = (other ?? "").trim();
    if (typed.length < 2) {
      return { ok: false, error: "Enter your department or unit name" };
    }
    return { ok: true, value: typed.toUpperCase() };
  }
  if (!DEPARTMENT_OPTIONS.includes(choice)) {
    return { ok: false, error: "Select a department from the list" };
  }
  return { ok: true, value: choice };
}

export function splitDepartment(department: string | null | undefined): {
  choice: string;
  other: string;
} {
  if (department && DEPARTMENT_OPTIONS.includes(department)) {
    return { choice: department, other: "" };
  }
  return { choice: department ? OTHER_DEPARTMENT : "", other: department ?? "" };
}

export function splitStaffNumber(staffNumber: string | null | undefined): {
  prefix: string;
  year: string;
  serial: string;
} {
  const [prefix = "", year = "", serial = ""] = (staffNumber ?? "").split("/");
  return { prefix, year, serial };
}
