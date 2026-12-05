import os from "node:os";
import path from "node:path";

/**
 * Menentukan apakah aplikasi berjalan di lingkungan serverless dengan root direktori read-only
 * (seperti Vercel Serverless / AWS Lambda), sehingga berkas cache sementara harus diarahkan ke `os.tmpdir()`.
 */
export function isServerlessReadOnlyRoot(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME || env.LAMBDA_TASK_ROOT,
  );
}

/**
 * Mengembalikan lokasi berkas cache lokal yang aman ditulis:
 * - Di Vercel / Lambda: `<os.tmpdir()>/simulator-security-cache/<filename>` (`/tmp/...`)
 * - Di pengembangan lokal: `<cwd>/.next/cache/<filename>`
 */
export function resolveRuntimeCachePath(
  filename: string,
  env: Record<string, string | undefined> = process.env,
): string {
  if (isServerlessReadOnlyRoot(env)) {
    return path.join(os.tmpdir(), "simulator-security-cache", filename);
  }
  return path.join(process.cwd(), ".next", "cache", filename);
}
