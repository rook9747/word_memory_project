import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 개발 서버에서만: 두 번째 테스트 계정을 127.0.0.1 주소(다른 세션)로 열기 위해
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: true,
  // 덱 상점은 '덱 공유'(/share)로 옮겼다. 예전 링크가 깨지지 않게 넘겨준다
  async redirects() {
    return [{ source: "/shop/decks", destination: "/share", permanent: true }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
