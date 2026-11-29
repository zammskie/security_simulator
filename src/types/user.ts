/** Peran pengguna yang didukung. Hanya dua peran — lihat MASTER_BLUEPRINT §2. */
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

/** Identitas pengguna aktif yang ditampilkan di shell aplikasi. */
export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
  shortName: string;
  subtitle: string;
}
