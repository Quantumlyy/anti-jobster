import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: { "/api/*": ["./db/*.sql"] },
  devIndicators: false,
};

export default nextConfig;
