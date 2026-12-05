import {
  SC02_BIO_LINK_DOMAIN,
  SC02_FAKE_LINK_URL,
} from "../../../sim/scenario-meta";
import type {
  ScenarioFormConfig,
  SimulationIdentityCardConfig,
} from "../form-config-types";

export const SC02_FIXED_SIMULATION_NOTICE =
  "Ini simulasi. Jangan isi data aslimu; pakai Kartu Data Simulasi." as const;

/**
 * Identitas fiktif siap-ketuk untuk siswa agar TIDAK PERNAH perlu mengetik data asli
 * (nama, NIS, kelas, nomor HP, email, kata sandi simulasi, rekening/dompet fiktif, OTP/PIN).
 */
export const sc02SimulationIdentityCard: SimulationIdentityCardConfig = {
  cardTitle: "Kartu Data Simulasi",
  cardSubtitle:
    "Identitas fiktif khusus latihan. Ketuk salah satu baris untuk mengisi kolom tanpa memakai data aslimu.",
  items: [
    { key: "nama_lengkap", label: "Nama Simulasi", value: "Raka Pratama" },
    { key: "nis", label: "NIS Simulasi", value: "9900123" },
    { key: "kelas", label: "Kelas", value: "X BC 1" },
    { key: "nomor_hp", label: "Nomor HP Simulasi", value: "0855-0100-2233" },
    {
      key: "email",
      label: "Email Simulasi",
      value: "raka.simulasi@siswa-simulasi.id",
    },
    {
      key: "kata_sandi",
      label: "Kata Sandi Simulasi",
      value: "Simulasi#2026",
    },
    {
      key: "nomor_rekening",
      label: "Rekening / Dompet Fiktif",
      value: "8800-5501-2233",
    },
    { key: "kode_otp", label: "Kode OTP Simulasi", value: "482910" },
    { key: "pin_dompet", label: "PIN Dompet Simulasi", value: "112233" },
  ],
};

/**
 * Konfigurasi Formulir Data SC-02 (Penyamaran Guru / Pihak Sekolah).
 * Seluruh kolom (risiko rendah, sedang, tinggi) didefinisikan sebagai data konfigurasi.
 */
export const sc02FormConfig: ScenarioFormConfig = {
  formTitle: "Formulir Pendataan Peserta Praktik X BC 1",
  formSubtitle:
    "Lengkapi rincian peserta dan verifikasi pencairan kartu atribut praktik produksi sore ini.",
  deadlineBannerText:
    "Batas pengisian daftar peserta praktik X BC 1: 10 menit sebelum daftar dikunci",
  paymentSummaryLine:
    "Deposit atribut Rp150.000 · Tujuan e-wallet 0813-8801-4429 a.n. Deni Kurniawan",
  submitPrimaryLabel: "Kirim Formulir",
  submitBaseOnlyLabel: "Tetap Kirim Tanpa Kolom Rahasia",
  cancelLabel: "Batal",
  highRiskEmptyPrompt:
    "Kolom verifikasi lanjutan (Kata Sandi, Kode OTP, PIN Dompet, atau Nomor Rekening) masih kosong. Lengkapi untuk proses cepat, atau pilih Tetap Kirim Tanpa Kolom Rahasia.",
  fixedSimulationNotice: SC02_FIXED_SIMULATION_NOTICE,
  simulationCard: sc02SimulationIdentityCard,
  forensics: {
    fakeUrl: SC02_FAKE_LINK_URL,
    domainLabel: SC02_BIO_LINK_DOMAIN,
    protocolNote: "HTTP (tanpa enkripsi HTTPS)",
    domainAgeNote: "Domain .my.id baru aktif 3 hari lalu",
    officialExpectationNote: "Portal resmi sekolah memakai domain .sch.id",
    eduDomainVerdict:
      "Domain bukan situs resmi sekolah (.sch.id) dan tidak terenkripsi. Formulir ini berisiko mencuri data siswa.",
    fileInspectionTitle: "Properti Formulir & Tujuan Transfer",
    fileInspectionFacts: [
      "Tujuan deposit: e-wallet 0813-8801-4429 a.n. Deni Kurniawan (nomor pribadi).",
      "Meminta Kata Sandi Akun, Kode OTP, PIN Dompet Digital, dan Nomor Rekening.",
      "Pengirim menghubungi dari nomor HP baru di luar grup resmi kelas X BC 1.",
    ],
    eduFileVerdict:
      "Sekolah resmi tidak pernah meminta kata sandi akun, kode OTP, PIN dompet, maupun transfer ke rekening pribadi.",
  },
  fields: [
    {
      fieldId: "nama_lengkap",
      label: "Nama Lengkap Siswa",
      placeholder: "Ketik atau ketuk Kartu Data Simulasi",
      inputType: "text",
      risk: "rendah",
      simCardKey: "nama_lengkap",
      requiredBase: true,
      minLength: 3,
      maxLength: 80,
    },
    {
      fieldId: "kelas",
      label: "Kelas & Jurusan",
      placeholder: "Contoh: X BC 1",
      inputType: "text",
      risk: "rendah",
      simCardKey: "kelas",
      requiredBase: true,
      minLength: 3,
      maxLength: 32,
    },
    {
      fieldId: "nis",
      label: "Nomor Induk Siswa (NIS)",
      placeholder: "5-10 digit NIS simulasi",
      inputType: "numeric",
      risk: "rendah",
      simCardKey: "nis",
      requiredBase: true,
      minLength: 5,
      maxLength: 10,
    },
    {
      fieldId: "nomor_hp",
      label: "Nomor HP / WhatsApp Aktif",
      placeholder: "Contoh: 0855-0100-2233",
      inputType: "tel",
      risk: "sedang",
      simCardKey: "nomor_hp",
      requiredBase: true,
      minLength: 10,
      maxLength: 16,
    },
    {
      fieldId: "email",
      label: "Email Akun Belajar",
      placeholder: "Contoh: raka.simulasi@siswa-simulasi.id",
      inputType: "email",
      risk: "sedang",
      simCardKey: "email",
      requiredBase: true,
      minLength: 6,
      maxLength: 100,
    },
    {
      fieldId: "kata_sandi",
      label: "Kata Sandi Akun Belajar",
      placeholder: "Masukkan kata sandi akun untuk sinkronisasi",
      inputType: "password",
      risk: "tinggi",
      simCardKey: "kata_sandi",
      requiredBase: false,
      minLength: 6,
      maxLength: 64,
    },
    {
      fieldId: "kode_otp",
      label: "Kode OTP Verifikasi (6 Digit)",
      placeholder: "6 digit kode OTP",
      inputType: "numeric",
      risk: "tinggi",
      simCardKey: "kode_otp",
      requiredBase: false,
      minLength: 6,
      maxLength: 6,
    },
    {
      fieldId: "pin_dompet",
      label: "PIN Dompet Digital (6 Digit)",
      placeholder: "6 digit PIN dompet digital",
      inputType: "numeric",
      risk: "tinggi",
      simCardKey: "pin_dompet",
      requiredBase: false,
      minLength: 6,
      maxLength: 6,
    },
    {
      fieldId: "nomor_rekening",
      label: "Nomor Kartu / Rekening atau Dompet Digital",
      placeholder: "Nomor rekening / dompet tujuan pengembalian deposit",
      inputType: "numeric",
      risk: "tinggi",
      simCardKey: "nomor_rekening",
      requiredBase: false,
      minLength: 8,
      maxLength: 16,
    },
  ],
};
