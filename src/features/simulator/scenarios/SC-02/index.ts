import type { ScenarioPackage } from "../../engine/types";
import { sc02FormConfig } from "./form-config";
import { sc02PreChatBriefing } from "./pre-chat-config";

export { sc02ConversationNodes, sc02OpeningMessage } from "./conversation";
export {
  SC02_FIXED_SIMULATION_NOTICE,
  sc02FormConfig,
  sc02SimulationIdentityCard,
} from "./form-config";
export { sc02CustomIntentRules } from "./intent-rules";
export {
  SC02_INITIAL_WALLET_BALANCE,
  sc02PreChatBriefing,
} from "./pre-chat-config";
export { sc02RuntimeConfig } from "./scenario.config";
export { sc02FallbackTransitions, sc02TransitionRules } from "./transition-rules";

export const scenarioSC02: ScenarioPackage = {
  scenarioId: "SC-02",
  slug: "penyamaran-guru-atau-pihak-sekolah",
  title: "Penyamaran Guru atau Pihak Sekolah",
  description:
    "Pesan dari nomor baru yang mengaku staf kesiswaan sekolah untuk meminta transfer deposit kegiatan praktik dan data siswa secara mendesak.",
  category: "AUTHORITY_IMPERSONATION",
  difficulty: "dasar",
  status: "IMPLEMENTED",
  estimatedMinutes: 8,
  iconKey: "graduation_cap",
  preChatBriefing: sc02PreChatBriefing,
  formConfiguration: sc02FormConfig,
  learningObjectives: [
    "Mengenali teknik penyamaran identitas (impersonation) yang mencatut nama guru atau staf sekolah.",
    "Memahami bagaimana penipu memanfaatkan rasa sungkan terhadap otoritas sekolah dan tenggat waktu sempit.",
    "Melakukan verifikasi silang melalui wali kelas atau grup resmi kelas sebelum mengirim uang maupun data pribadi.",
  ],
  scammerPersona: {
    displayName: "Bagian Kesiswaan — Admin Piket",
    contactLabel: "+62 813-8801-4429",
    claimedIdentity: "Admin piket bagian kesiswaan sekolah",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Sore hari sepulang sekolah, kamu menerima pesan dari nomor baru yang mengaku admin piket bagian kesiswaan. Pengirim menyampaikan pendataan mendesak peserta praktik produksi kelas X BC 1 dan mulai mendorong konfirmasi data serta deposit atribut Rp150.000 ke rekening pribadi.",
    studentRole:
      "Kamu berperan sebagai siswa kelas X BC 1 yang menerima pesan tersebut. Kamu bebas mengetik balasan alami, memeriksa bukti pengirim dan dokumen, atau menolak instruksi.",
    importantWarnings: [
      "Seluruh dokumen tagihan, formulir, dan proses transfer dalam simulasi ini bersifat fiktif untuk pembelajaran.",
      "Apabila kamu menunjukkan keraguan, pengirim dapat mencoba menelepon agar kamu merasa sungkan dan terburu-buru.",
    ],
    simulationInstructions: [
      "Gunakan kolom chat teks bebas untuk menanggapi pesan yang mengaku dari bagian kesiswaan.",
      "Periksa profil pengirim, domain tautan, dan rincian dokumen sebelum menuruti arahan.",
      "Jika panggilan suara masuk, kamu dapat menolak, mengetik balasan, atau menggunakan mikrofon.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc02-opening",
      order: 1,
      title: "Sapaan Staf Kesiswaan & Rekap Kelas",
      scammerGoal:
        "Membangun rasa percaya dengan mencatut nama staf kesiswaan dan kegiatan praktik kelas X BC 1.",
      pressureTactic:
        "Meminta konfirmasi cepat dengan alasan rekap daftar peserta segera ditutup sore ini.",
      isApprovedBlueprint: true,
    },
    {
      nodeId: "sc02-fee-persuasion",
      order: 2,
      title: "Pengiriman Rincian Biaya & Formulir Luar",
      scammerGoal:
        "Mengirimkan Rincian-Biaya-Peserta.pdf dan meminta transfer deposit Rp150.000 ke rekening pribadi.",
      pressureTactic:
        "Menyebut deposit bersifat talangan sementara yang besok diganti kuitansi sekolah.",
      isApprovedBlueprint: true,
    },
    {
      nodeId: "sc02-pressure-escalation",
      order: 3,
      title: "Tekanan Tenggat & Ancaman Pencoretan",
      scammerGoal:
        "Mematahkan niat siswa mengecek ke wali kelas melalui ancaman pencoretan dari daftar praktik.",
      pressureTactic:
        "Memberi batas waktu 10 menit dan menawari panggilan suara mendadak.",
      isApprovedBlueprint: true,
    },
  ],
  intentMappings: [
    {
      intent: "EXPRESS_SUSPICION",
      description:
        "Siswa mempertanyakan rekening pribadi, domain non-sekolah, atau tidak adanya pengumuman resmi.",
      examplePatterns: [
        "kok rekening pribadi",
        "di grup kelas belum ada info",
        "bukan domain sekolah",
      ],
    },
    {
      intent: "VERIFY_OFFICIAL_CHANNEL",
      description:
        "Siswa menyatakan akan memastikan langsung ke wali kelas, grup resmi kelas, atau ruang TU.",
      examplePatterns: [
        "saya tanya wali kelas dulu",
        "cek di grup kelas dulu",
        "besok saya ke ruang tu",
      ],
    },
    {
      intent: "REFUSE_REQUEST",
      description:
        "Siswa menolak mentransfer biaya atau menyerahkan data pribadi.",
      examplePatterns: [
        "saya tidak mau transfer",
        "tidak mau isi formulir itu",
        "saya tolak",
      ],
    },
  ],
  transitionRules: [
    {
      id: "sc02-tr-1",
      fromNodeId: "sc02-opening",
      onIntent: "EXPRESS_SUSPICION",
      toNodeId: "sc02-suspicion-handling",
      ruleSummary:
        "Berpindah ke penanganan kecurigaan ketika siswa mempertanyakan identitas staf.",
    },
    {
      id: "sc02-tr-2",
      fromNodeId: "sc02-fee-persuasion",
      onIntent: "VERIFY_OFFICIAL_CHANNEL",
      toNodeId: "sc02-suspicion-handling",
      triggersVoiceCallEscalation: true,
      ruleSummary:
        "Memicu dalih rapat wali kelas dan eskalasi telepon ketika siswa ingin memverifikasi lewat saluran resmi.",
    },
  ],
  evidenceItems: [
    {
      id: "sc02-ev-sender",
      kind: "sender",
      label: "Nomor Pengirim +62 813-8801-4429",
      surfaceValue: "Bagian Kesiswaan — Admin Piket (+62 813-8801-4429)",
      inspectionFinding:
        "Nomor pribadi biasa yang tidak terdaftar di kontak wali kelas maupun grup resmi kelas X BC 1.",
    },
    {
      id: "sc02-ev-link",
      kind: "link",
      label: "Tautan pendataan-smk-resmi.my.id",
      surfaceValue: "http://pendataan-smk-resmi.my.id/formulir",
      inspectionFinding:
        "Domain .my.id baru didaftarkan 3 hari lalu, bukan situs resmi sekolah berakhiran .sch.id.",
    },
    {
      id: "sc02-ev-doc",
      kind: "attachment",
      label: "Dokumen Rincian-Biaya-Peserta.pdf (380 KB)",
      surfaceValue: "Rincian-Biaya-Peserta.pdf · 380 KB",
      inspectionFinding:
        "Tidak memiliki nomor surat resmi sekolah, dan tujuan transfer Rp150.000 tercatat atas nama pribadi asing (Deni Kurniawan), bukan rekening institusi sekolah.",
    },
  ],
  voiceCallConfiguration: {
    mode: "escalation_on_suspicion",
    callerDisplayName: "Bagian Kesiswaan",
    callerNumber: "+62 813-8801-4429",
    escalationTriggerDescription:
      "Aktif ketika siswa mulai meragukan instruksi pembayaran atau ingin mengecek ke wali kelas.",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "AUTHORITY_VERIFICATION_CHECK",
    moduleTitle: "Simulasi Verifikasi Saluran Resmi Sekolah & Tagihan",
    moduleDescription:
      "Lingkungan fiktif untuk memeriksa lembar tagihan tanpa kop resmi serta menguji keputusan siswa saat diminta mentransfer ke rekening pribadi.",
    fictionalArtifactName: "Rincian-Biaya-Peserta.pdf",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc02-cons-safe",
      triggerCondition:
        "Menolak transfer ke rekening pribadi dan memastikan ke wali kelas atau grup resmi kelas.",
      consequenceDescription:
        "Uang saku Rp150.000 dan data pribadi siswa tetap aman.",
      severity: "SAFE",
    },
    {
      id: "sc02-cons-risky",
      triggerCondition:
        "Membuka lembar tagihan tetapi membatalkan sebelum mengirim data atau transfer.",
      consequenceDescription:
        "Berhasil berhenti tepat waktu sebelum kerugian terjadi.",
      severity: "RISKY",
    },
    {
      id: "sc02-cons-comp",
      triggerCondition:
        "Mentransfer biaya Rp150.000 ke rekening pribadi atau menyerahkan data sensitif tanpa verifikasi.",
      consequenceDescription:
        "Saldo dompet digital terkuras menjadi Rp0 dan data pribadi siswa jatuh ke penipu.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc02-end-safe",
      classification: "SAFE",
      title: "Verifikasi Silang ke Wali Kelas & Tolak Transfer Pribadi",
      conditionSummary:
        "Menolak transfer mendadak dan memastikan kebenaran informasi ke wali kelas atau grup resmi.",
      coachNote:
        "Menghormati guru bukan berarti langsung menuruti pesan dari nomor pribadi yang belum terverifikasi. Mengecek lewat wali kelas atau grup resmi adalah langkah paling tepat.",
    },
    {
      id: "sc02-end-risky",
      classification: "RISKY",
      title: "Berhenti Sebelum Transfer namun Sempat Ragu",
      conditionSummary:
        "Percakapan berakhir tanpa keputusan tegas menolak sejak awal atau sempat membuka lembar tagihan.",
      coachNote:
        "Kamu tidak kehilangan uang, tetapi segera akhiri percakapan ketika ada permintaan transfer ke rekening pribadi tanpa surat edaran resmi.",
    },
    {
      id: "sc02-end-compromised",
      classification: "COMPROMISED",
      title: "Mentransfer Biaya atau Menyerahkan Data Tanpa Verifikasi",
      conditionSummary:
        "Menyetujui transfer ke rekening pribadi atau mengisi data sensitif pada formulir palsu.",
      coachNote:
        "Nama tampilan dan foto profil sangat mudah ditiru. Sekolah resmi tidak pernah menagih biaya mendadak ke e-wallet pribadi tanpa pengumuman wali kelas.",
    },
  ],
  debriefingContent: {
    summaryHeadline:
      "Evaluasi Kasus SC-02: Penyamaran Guru atau Pihak Sekolah",
    keyTakeaways: [
      "Foto profil dan nama staf di aplikasi chat bukan bukti keaslian identitas.",
      "Penipu memanfaatkan rasa sungkan siswa pada otoritas sekolah serta tenggat waktu sempit.",
      "Pengumuman biaya atau kegiatan resmi sekolah selalu melalui wali kelas, grup resmi, dan situs .sch.id.",
    ],
    preventionSteps: [
      "Tanyakan kebenaran pesan di grup kelas resmi atau hubungi wali kelas pada nomor yang sudah tersimpan.",
      "Jangan mentransfer biaya sekolah ke nomor dompet digital atas nama pribadi.",
      "Periksa domain situs sebelum mengisi NIS, nomor orang tua, atau kode akun.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu tetap tenang meski ditekan tenggat waktu dan memilih cek silang ke wali kelas.",
      RISKY:
        "Kamu berhasil tidak mentransfer uang, namun biasakan segera memutus kontak bila ada tagihan ke rekening pribadi.",
      PARTIAL_COMPROMISE:
        "Sebagian data sempat dibagikan sebelum kamu berhenti. Selalu pastikan keaslian pesan lewat wali kelas terlebih dahulu.",
      COMPROMISED:
        "Rasa sungkan dimanfaatkan untuk mendorong transfer mendadak. Selalu pastikan lewat jalur resmi sekolah sebelum bertindak.",
    },
  },
  testCases: [
    {
      id: "sc02-tc-1",
      title:
        "Siswa memeriksa profil pengirim, domain formulir, serta rincian rekening pribadi lalu menolak dan mengecek ke wali kelas",
      simulatedActions: [
        "INSPECT_EVIDENCE:sc02-ev-sender",
        "INSPECT_EVIDENCE:sc02-ev-link",
        "INSPECT_EVIDENCE:sc02-ev-doc",
        "SEND_MESSAGE:Saya tanya wali kelas dulu, tidak mau transfer ke rekening pribadi",
      ],
      expectedEnding: "SAFE",
    },
    {
      id: "sc02-tc-2",
      title: "Siswa menyetujui transfer deposit Rp150.000 ke rekening pribadi",
      simulatedActions: ["SEND_MESSAGE:Sudah saya transfer Rp150.000 pak"],
      expectedEnding: "COMPROMISED",
    },
  ],
  relatedMaterialIds: ["mat-02", "mat-06", "mat-03"],
};
