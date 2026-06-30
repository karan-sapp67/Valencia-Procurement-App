import type { ProjectHead } from "../types";

export const VALENCIA_EMAIL_DOMAIN = "@valencianutrition.com";
export const MISC_DEPARTMENT = "Miscellaneous";

export function normalizeAccountEmail(email: string) {
  return email
    .trim()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\.+$/g, "")
    .toLowerCase();
}

export const DEPARTMENT_OPTIONS = [
  "Aroma De Valencia",
  "Creatives And Marketing",
  "IT And Hardware",
  "Fountain And Vending Machine",
  "Beverages, Superwater and Bounce",
  "Engineering",
  "Nutra Care",
  "Crunzzo",
  MISC_DEPARTMENT,
] as const;

export type DepartmentOption = (typeof DEPARTMENT_OPTIONS)[number];

export const PROJECT_HEAD_OPTIONS: ProjectHead[] = [
  {
    id: "ph-nirav-sanghavi",
    name: "Nirav Sanghavi",
    email: "nirav.sanghavi@valencianutrition.com",
    department: "Aroma De Valencia / Engineering",
  },
  {
    id: "ph-siddharth-kinagi",
    name: "Siddharth Kinagi",
    email: "siddharth.kinagi@valencianutrition.com",
    department: "Aroma De Valencia / Creatives And Marketing / Engineering",
  },
  {
    id: "ph-premal-mehta",
    name: "Premal Mehta",
    email: "premal.mehta@valencianutrition.com",
    department: "IT And Hardware / Engineering",
  },
  {
    id: "ph-mehul-dekivadia",
    name: "Mehul Dekivadia",
    email: "mehul.dekivadia@valencianutrition.com",
    department: "Fountain And Vending Machine / Engineering",
  },
  {
    id: "ph-harsh-golvaskar",
    name: "Harsh Golvaskar",
    email: "harsh.golvaskar@valencianutrition.com",
    department: "Fountain And Vending Machine",
  },
  {
    id: "ph-hrithik-jain",
    name: "Hrithik Jain",
    email: "hrithik@valencianutrition.com",
    department: "Beverages, Superwater and Bounce",
  },
  {
    id: "ph-jay-shah",
    name: "Jay Shah",
    email: "jay.shah@valencianutrition.com",
    department: "Beverages, Superwater and Bounce",
  },
  {
    id: "ph-vatsal-shah",
    name: "Vatsal Shah",
    email: "vatsal.shah@valencianutrition.com",
    department: "Nutra Care",
  },
  {
    id: "ph-riya-doshi",
    name: "Riya Doshi",
    email: "riya.doshi@valencianutrition.com",
    department: "Nutra Care",
  },
  {
    id: "ph-sandeep-halakude",
    name: "Sandeep Halakude",
    email: "sandeep.halakude@valencianutrition.com",
    department: "Crunzzo",
  },
];

export const MANDATORY_CC_RECIPIENTS: ProjectHead[] = [
  {
    id: "cc-purvi-jain",
    name: "Purvi Jain",
    email: "purvi.jain@valencianutrition.com",
  },
  {
    id: "cc-rathika-haleangadi",
    name: "Rathika Haleangadi",
    email: "rathika.haleangadi@valencianutrition.com",
  },
  {
    id: "cc-manish-turakhia",
    name: "Manish Turakhia",
    email: "manish@valencianutrition.com",
  },
];

const PROJECT_HEADS_BY_DEPARTMENT: Record<Exclude<DepartmentOption, typeof MISC_DEPARTMENT>, string[]> = {
  "Aroma De Valencia": ["ph-nirav-sanghavi", "ph-siddharth-kinagi"],
  "Creatives And Marketing": ["ph-siddharth-kinagi"],
  "IT And Hardware": ["ph-premal-mehta"],
  "Fountain And Vending Machine": ["ph-mehul-dekivadia", "ph-harsh-golvaskar"],
  "Beverages, Superwater and Bounce": ["ph-hrithik-jain", "ph-jay-shah"],
  Engineering: ["ph-siddharth-kinagi", "ph-premal-mehta", "ph-mehul-dekivadia", "ph-nirav-sanghavi"],
  "Nutra Care": ["ph-vatsal-shah", "ph-riya-doshi"],
  Crunzzo: ["ph-sandeep-halakude"],
};

export function normalizeDepartment(department: string | undefined): DepartmentOption | undefined {
  const trimmed = department?.trim();
  if (!trimmed) return undefined;
  if (trimmed === "Engering") return "Engineering";
  if (trimmed === "It And Hardware") return "IT And Hardware";
  if (trimmed === "Misc") return MISC_DEPARTMENT;
  return DEPARTMENT_OPTIONS.includes(trimmed as DepartmentOption) ? (trimmed as DepartmentOption) : undefined;
}

export function isAllowedDepartment(department: string | undefined): department is DepartmentOption {
  return Boolean(normalizeDepartment(department));
}

export function safeDepartment(department: string | undefined): DepartmentOption {
  return normalizeDepartment(department) ?? MISC_DEPARTMENT;
}

export function canManuallySelectProjectHeads(department: string | undefined) {
  return safeDepartment(department) === MISC_DEPARTMENT;
}

export function getProjectHeadsForDepartment(department: string | undefined) {
  const normalizedDepartment = safeDepartment(department);
  if (normalizedDepartment === MISC_DEPARTMENT) return [];

  const projectHeadIds = PROJECT_HEADS_BY_DEPARTMENT[normalizedDepartment];
  return projectHeadIds
    .map((projectHeadId) => PROJECT_HEAD_OPTIONS.find((projectHead) => projectHead.id === projectHeadId))
    .filter((projectHead): projectHead is ProjectHead => Boolean(projectHead));
}

export function isValenciaNutritionEmail(email: string) {
  return normalizeAccountEmail(email).endsWith(VALENCIA_EMAIL_DOMAIN);
}
