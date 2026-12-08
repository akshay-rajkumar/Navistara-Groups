import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    formats: ["image/avif", "image/webp"],
    unoptimized: false,
  },
  serverExternalPackages: ["@neon/config", "pg", "ws", "nodemailer"],
  transpilePackages: ["three"],
  poweredByHeader: false,
};

export default nextConfig;
