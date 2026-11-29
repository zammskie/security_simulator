# Scenario Data Structure — Universal Simulator Engine & Scenario Packages

Dokumen ini menjelaskan model data TypeScript yang menghubungkan **Universal Simulator Engine** dengan **Delapan Paket Skenario (`SC-01` s.d. `SC-08`)**.

Lokasi implementasi kode:
- Kontrak mesin inti: `src/features/simulator/engine/types.ts`
- Kontrak modul simulasi: `src/features/simulator/modules/types.ts`
- Paket skenario (`SC-01`..`SC-08`): `src/features/simulator/scenarios/SC-01` s.d. `SC-08`
- Registri terpusat: `src/features/simulator/scenarios/registry.ts`

---

## 1. Struktur Direktori `src/features/simulator`

```text
src/features/simulator/
├── contracts/
│   ├── engine-contracts.ts   # Kontrak NarrativeStage, IntentCategory, RuntimeScenarioConfig, SessionState
│   ├── event-contracts.ts    # Kontrak 12 tipe SimulatorEventRecord
│   └── index.ts
├── engine/
│   ├── types.ts              # Kontrak ScenarioPackage, StateMachine, Intent, Consequence, Ending
│   ├── intent-classifier.ts  # Klasifikasi intent bahasa Indonesia berbasis aturan deterministik
│   ├── event-manager.ts      # Manajer riwayat event append-only
│   ├── branching-engine.ts   # Validator grafik & evaluator transisi percabangan
│   ├── response-engine.ts    # Pemilih respons adaptif anti-repetisi
│   ├── state-machine.ts      # State machine skenario & pelacakan izin historis
│   ├── conversation-engine.ts# Orkestrator putaran percakapan universal
│   └── index.ts
├── runtime/
│   ├── session-manager.ts    # Repository sesi simulasi (InMemory + kontrak masa depan)
│   ├── simulator-runtime.ts  # Pengendali runtime sesi simulasi
│   └── index.ts
├── components/
│   ├── conversation-simulator-workspace.tsx
│   ├── simulator-message-feed.tsx
│   ├── simulator-status-timeline.tsx
│   └── simulator-stage-meta.ts
├── modules/
│   ├── types.ts              # Kontrak EvidenceInspector, VoiceCall, DevicePermission, Debriefing
│   └── index.ts
├── scenarios/
│   ├── SC-01/                # Penipuan Pengiriman Paket (IMPLEMENTED: scenario.config, conversation, intent-rules, transition-rules)
│   ├── SC-02..SC-08/         # Paket skenario terjadwal (PLANNED)
│   └── registry.ts           # Centralized Scenario Registry & Runtime Loader
└── __tests__/
    └── engine.test.ts        # 15 kasus uji otomatis (TEST 01 - TEST 14 + validasi grafik)
```

---

## 2. Entitas Utama `ScenarioPackage`

Setiap paket skenario mengimplementasikan antarmuka `ScenarioPackage` yang mencakup:

| Field | Tipe | Deskripsi |
| --- | --- | --- |
| `scenarioId` | `ScenarioId` (`"SC-01"` .. `"SC-08"`) | Identitas unik paket skenario |
| `slug` | `string` | Slug URL ramah bacaan (kompatibel dengan rute `/student/scenarios/[scenarioId]`) |
| `title` | `string` | Judul skenario berbahasa Indonesia |
| `description` | `string` | Ringkasan skenario untuk kartu katalog |
| `category` | `ThreatCategory` | Kategori ancaman siber |
| `difficulty` | `Difficulty` (`"dasar" \| "menengah" \| "lanjut"`) | Tingkat kesulitan |
| `status` | `ScenarioDevelopmentStatus` | Status kesiapan (`PLANNED`, `BLUEPRINT_READY`, `IMPLEMENTED`, `TESTED`, `AVAILABLE`) |
| `estimatedMinutes` | `number` | Estimasi durasi belajar dalam menit |
| `iconKey` | `ScenarioIconKey` | Kunci ikon representatif skenario |
| `learningObjectives` | `string[]` | Daftar tujuan pembelajaran spesifik skenario |
| `scammerPersona` | `ScammerPersonaConfig` | Nama tampilan, label kontak, klaim identitas, dan kanal awal |
| `scenarioFacts` | `ScenarioFactsConfig` | Situasi latar belakang, peran siswa, peringatan penting, dan instruksi simulasi |
| `conversationNodes` | `ConversationNodeDefinition[]` | Daftar tahapan/node percakapan (`id`, `order`, `title`, `scammerGoal`, `pressureTactic`, `isApprovedContent`) |
| `intentMappings` | `IntentMappingRule[]` | Pemetaan pola respons teks bebas siswa ke intent standar |
| `transitionRules` | `TransitionRuleDefinition[]` | Aturan perpindahan antar-node atau pemicu eskalasi (mis. Voice Call) |
| `evidenceItems` | `ScenarioEvidenceConfig[]` | Elemen yang dapat diklik pada Evidence Inspector beserta temuan forensiknya |
| `voiceCallConfiguration` | `VoiceCallConfiguration` | Konfigurasi ketersediaan dan pemicu panggilan suara |
| `simulationConfiguration` | `SimulationModuleConfiguration` | Konfigurasi modul aksi perangkat/transaksi fiktif (mis. izin `SMS_ACCESS`, `NOTIFICATION_ACCESS`, `ACCESSIBILITY_ACCESS`) |
| `consequenceRules` | `ConsequenceRuleDefinition[]` | Aturan konsekuensi atas tindakan siswa |
| `endingDefinitions` | `EndingDefinition[]` | Definisi syarat ending (`SAFE`, `PARTIAL_COMPROMISE`, `RISKY`, `COMPROMISED`) |
| `debriefingContent` | `DebriefingConfig` | Ringkasan reflektif, Coach Note per klasifikasi ending, dan langkah pencegahan |
| `testCases` | `ScenarioTestCase[]` | Skenario uji validasi perilaku mesin pada paket skenario tersebut |
| `relatedMaterialIds` | `string[]` | Daftar ID modul materi pembelajaran yang relevan |

---

## 3. Pelacakan Izin & Log Historis (`PermissionStateRecord`)

Khusus untuk modul `APK_PERMISSION_SANDBOX` (`SC-01`), mesin melacak izin menggunakan struktur:

```ts
export type SimulatedPermissionType =
  | "SMS_ACCESS"
  | "NOTIFICATION_ACCESS"
  | "ACCESSIBILITY_ACCESS";

export interface PermissionGrantState {
  permission: SimulatedPermissionType;
  currentlyGranted: boolean;
  everGrantedInSession: boolean;
  grantedAt?: string;
  revokedAt?: string;
}
```

- `everGrantedInSession` tidak pernah kembali menjadi `false` meskipun siswa mencabut izin (`currentlyGranted = false`).
- Aturan ending `PARTIAL_COMPROMISE` pada `SC-01` memeriksa apakah jumlah izin dengan `everGrantedInSession === true` berada pada rentang `1..2` (minimal satu izin sensitif diberikan, tetapi belum ketiganya).

---

## 4. Pemisahan Data Siswa vs. Cetak Biru Mesin

Untuk mematuhi prinsip **Coach Note hanya setelah simulasi selesai** dan **tidak ada bocoran red flag saat briefing**:
- Halaman siswa (`/student/scenarios` dan `/student/scenarios/[scenarioId]`) hanya menerima proyeksi publik (`StudentScenarioCatalogItem` dan `StudentScenarioDetailView`).
- Proyeksi siswa **tidak menyertakan** `inspectionFinding` dari bukti rahasia, detail `transitionRules`, maupun `coachNote` dari sesi yang belum selesai.
- Cetak biru lengkap (`ScenarioPackage`) hanya digunakan oleh **Universal Simulator Engine** di sisi server/engine dan halaman tinjauan **Admin** (`/admin/scenarios/[slug]`).
