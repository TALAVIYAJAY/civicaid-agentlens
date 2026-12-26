import type { NextConfig } from "next";

const corsHeaders = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
  { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/agent-manifest.json", headers: corsHeaders },
      { source: "/links.json", headers: corsHeaders },
      { source: "/runtime.js", headers: corsHeaders },
      { source: "/networks/:path*", headers: corsHeaders },
      { source: "/peers/:path*", headers: corsHeaders },
    ];
  },
};

export default nextConfig;
