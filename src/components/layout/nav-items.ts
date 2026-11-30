import type { Role } from "../../types";

export type NavIconKey =
  | "dashboard"
  | "materials"
  | "scenarios"
  | "progress"
  | "students";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  code: string;
  icon: NavIconKey;
}

export const STUDENT_NAV_ITEMS: NavItem[] = [
  {
    href: "/student/dashboard",
    label: "Beranda",
    shortLabel: "Beranda",
    code: "01",
    icon: "dashboard",
  },
  {
    href: "/student/scenarios",
    label: "Latihan Chat",
    shortLabel: "Latihan",
    code: "02",
    icon: "scenarios",
  },
  {
    href: "/student/materials",
    label: "Materi",
    shortLabel: "Materi",
    code: "03",
    icon: "materials",
  },
  {
    href: "/student/progress",
    label: "Riwayat",
    shortLabel: "Riwayat",
    code: "04",
    icon: "progress",
  },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    href: "/teacher",
    label: "Sesi Asesmen",
    shortLabel: "Asesmen",
    code: "01",
    icon: "dashboard",
  },
  {
    href: "/teacher/assessments/new",
    label: "Buat Sesi",
    shortLabel: "Buat Sesi",
    code: "02",
    icon: "progress",
  },
  {
    href: "/teacher/practice",
    label: "Coba Skenario",
    shortLabel: "Latihan",
    code: "03",
    icon: "scenarios",
  },
  {
    href: "/admin/dashboard",
    label: "Pantauan Kelas",
    shortLabel: "Kelas",
    code: "04",
    icon: "students",
  },
];

export function getNavItemsForRole(role: Role): NavItem[] {
  return role === "admin" ? ADMIN_NAV_ITEMS : STUDENT_NAV_ITEMS;
}
