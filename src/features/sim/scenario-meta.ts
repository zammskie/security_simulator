import { CLUES, LINE } from "./nodes";

export const SC02_CANONICAL_DOC_LABEL = "Rincian-Biaya-Peserta.pdf · 380 KB";
export const SC02_BIO_LINK_DOMAIN = "pendataan-smk-resmi.my.id";
export const SC02_FAKE_LINK_URL = "http://pendataan-smk-resmi.my.id/formulir";

export interface ScenarioAttachmentMeta {
  filename: string;
  sizeLabel: string;
  isApk: boolean;
}

export interface ScenarioBioLinkMeta {
  bioDomain: string;
  linkUrl: string;
  linkCardTitle: string;
  senderRoleTail: string;
  domainFinding: string;
  linkRows: ReadonlyArray<readonly [string, string]>;
  linkVerdict: string;
}

export function getScenarioActorShortName(scenarioId?: string): string {
  if (scenarioId === "SC-02") return "Pak Hendra";
  return "Andi";
}

export function getScenarioAttachmentMeta(
  scenarioId?: string,
  attachmentLabel?: string,
): ScenarioAttachmentMeta {
  if (attachmentLabel) {
    const parts = attachmentLabel.split("·").map((p) => p.trim());
    const filename = parts[0] || (scenarioId === "SC-02" ? "Rincian-Biaya-Peserta.pdf" : "Foto-Paket.apk");
    const sizeLabel = parts[1] || (scenarioId === "SC-02" ? "380 KB" : "4,2 MB");
    return {
      filename,
      sizeLabel,
      isApk: filename.toLowerCase().endsWith(".apk"),
    };
  }
  if (scenarioId === "SC-02") {
    return {
      filename: "Rincian-Biaya-Peserta.pdf",
      sizeLabel: "380 KB",
      isApk: false,
    };
  }
  return {
    filename: "Foto-Paket.apk",
    sizeLabel: "4,2 MB",
    isApk: true,
  };
}

export function getScenarioBioLinkMeta(scenarioId?: string): ScenarioBioLinkMeta {
  if (scenarioId === "SC-02") {
    return {
      bioDomain: SC02_BIO_LINK_DOMAIN,
      linkUrl: SC02_FAKE_LINK_URL,
      linkCardTitle: "Formulir Pendataan Siswa",
      senderRoleTail:
        "tidak terdaftar di kontak wali kelas maupun grup resmi kelas X BC 1.",
      domainFinding:
        "Domain .my.id baru didaftarkan 3 hari lalu, bukan situs resmi sekolah (.sch.id).",
      linkRows: [
        ["Domain", SC02_BIO_LINK_DOMAIN],
        ["Umur domain", "Baru aktif 3 hari lalu"],
        ["Situs sekolah", "Wajib memakai .sch.id"],
      ],
      linkVerdict:
        "Formulir tiruan di luar situs resmi sekolah — berisiko mencuri data siswa dan mengarahkan transfer ke rekening pribadi.",
    };
  }

  return {
    bioDomain: "cek-resi-paketku.my.id",
    linkUrl: LINE,
    linkCardTitle: "Cek Resi Paket",
    senderRoleTail: "bukan akun bisnis resmi ekspedisi.",
    domainFinding:
      "Domain .my.id baru didaftarkan 2 hari lalu, bukan situs resmi ekspedisi.",
    linkRows: CLUES.link.rows,
    linkVerdict: CLUES.link.res,
  };
}

export function getScenarioGradualBaitText(scenarioId?: string): string {
  if (scenarioId === "SC-02") {
    return "Supaya namamu tidak terlewat di rekap sore ini, coba cek dulu lembar rincian deposit atribut peserta praktik kelas X BC 1 ini sebentar ya Nak.";
  }
  return "Biar Kakak yakin ini bukan salah alamat, coba cek dulu bukti foto fisik paket yg basah kena hujan dari alat scan gudang ini sebentar ya Kak.";
}

export function getScenarioTimeoutFallbackText(scenarioId?: string): string {
  if (scenarioId === "SC-02") {
    return "Halo Nak, masih tersambung? Tolong segera dikonfirmasi rincian kepesertaan kelas X BC 1 sore ini ya.";
  }
  return "Halo Kak, masih tersambung? Tolong segera dicek berkas foto paketnya ya.";
}
