import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libsql 原生綁定不能被打包，交給 Node 直接 require
  serverExternalPackages: ["@libsql/client", "@node-rs/argon2"],
  // 區網手機以 https://192.168.x.x 連進來時，Server Actions 需要放行該 origin
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "*.local:3000", "192.168.*.*:3000", "10.*.*.*:3000", "172.*.*.*:3000"],
    },
  },
};

export default nextConfig;
