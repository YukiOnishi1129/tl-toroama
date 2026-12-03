import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // ビルドIDを固定する（デフォルトは毎回ランダムで全ファイルが変わり、rsync が毎回全件転送になるため）
  // CI ではコミットSHA、ローカルでは null（= Next.js デフォルト）
  generateBuildId: async () => process.env.GITHUB_SHA ?? null,
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
};

export default nextConfig;
