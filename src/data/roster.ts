import type { ClassGroup, Student, Teacher } from "@/types";

export const TEACHERS: Teacher[] = [
  { id: "t-01", fullName: "Rina Kartikasari, S.Kom.", subject: "Informatika" },
];

export const CLASS_GROUPS: ClassGroup[] = [
  {
    id: "x-bc-1",
    name: "X BC 1",
    program: "Broadcasting dan Perfilman",
    school: "SMK Negeri 1 Semarang",
    academicYear: "2026/2027",
    semester: "Ganjil",
    teacherId: "t-01",
  },
];

const NAMES: [string, string][] = [
  ["Alya Putri Ramadhani", "Alya"],
  ["Adit Prasetyo Nugroho", "Adit"],
  ["Bagas Aditya Saputra", "Bagas"],
  ["Bunga Ayu Kinanti", "Bunga"],
  ["Cahya Nur Fitriani", "Cahya"],
  ["Daffa Rizky Maulana", "Daffa"],
  ["Dewi Anggraini Safitri", "Dewi"],
  ["Dimas Arya Wicaksono", "Dimas"],
  ["Elsa Novitasari", "Elsa"],
  ["Fajar Setiawan", "Fajar"],
  ["Farah Nabila Azzahra", "Farah"],
  ["Galih Pratama Putra", "Galih"],
  ["Gita Ayu Lestari", "Gita"],
  ["Hafiz Akbar Ramadhan", "Hafiz"],
  ["Indah Permatasari", "Indah"],
  ["Irfan Maulana Yusuf", "Irfan"],
  ["Jihan Aulia Rahma", "Jihan"],
  ["Kevin Andrianto", "Kevin"],
  ["Laras Sekar Arum", "Laras"],
  ["Muhammad Rafi Alfarizi", "Rafi"],
  ["Nadia Salsabila", "Nadia"],
  ["Naufal Hakim Pratama", "Naufal"],
  ["Nisa Khoirunnisa", "Nisa"],
  ["Oktavia Dwi Rahayu", "Okta"],
  ["Panji Satrio Utomo", "Panji"],
  ["Putri Wulandari", "Putri"],
  ["Raka Bima Saputra", "Raka"],
  ["Rani Kusumawardani", "Rani"],
  ["Reza Firmansyah", "Reza"],
  ["Salma Hanifah", "Salma"],
  ["Satria Yoga Pamungkas", "Satria"],
  ["Tiara Maharani", "Tiara"],
  ["Umar Faruq Hidayat", "Umar"],
  ["Vina Oktaviani", "Vina"],
  ["Wahyu Dwi Kurniawan", "Wahyu"],
  ["Zahra Amelia Putri", "Zahra"],
];

export const STUDENTS: Student[] = NAMES.map(([fullName, nickname], index) => ({
  id: `s-${String(index + 1).padStart(2, "0")}`,
  nis: String(2526101 + index).padStart(7, "0"),
  fullName,
  nickname,
  classId: "x-bc-1",
}));

/** Siswa yang dipakai untuk role preview. */
export const PREVIEW_STUDENT_ID = "s-01";
export const PREVIEW_TEACHER_ID = "t-01";
