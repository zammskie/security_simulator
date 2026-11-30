/** Peran pengguna yang didukung. Hanya dua peran: SISWA (`student`) dan GURU (`admin`). */
export type Role = "student" | "admin";

export interface ClassGroup {
  id: string;
  name: string;
  program: string;
  school: string;
  academicYear: string;
  semester: string;
  teacherId: string;
}

export interface Teacher {
  id: string;
  fullName: string;
  subject: string;
}

export interface Student {
  id: string;
  nis: string;
  fullName: string;
  nickname: string;
  classId: string;
}

/** Identitas pengguna aktif yang diselesaikan murni di sisi server. */
export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
  shortName: string;
  subtitle: string;
  /** ID kelas terverifikasi server (mis. `'x-bc-1'`). */
  classId?: string;
  /** Nama kelas terverifikasi server (mis. `'X BC 1'`). */
  className?: string;
}
