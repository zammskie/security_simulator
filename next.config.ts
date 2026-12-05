import type { NextConfig } from "next";

/** Konfigurasi aplikasi Simulator Security. */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  cleanDistDir: Boolean(process.env.VERCEL),
  experimental: {
    cpus: 1,
  },
};

export default nextConfig;
