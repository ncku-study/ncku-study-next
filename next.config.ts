import type { NextConfig } from "next";
import path from "path";

const noStoreHeaders = [
  { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, proxy-revalidate' },
  { key: 'Pragma', value: 'no-cache' },
  { key: 'Expires', value: '0' },
  { key: 'Surrogate-Control', value: 'no-store' },
];

const publicApiCacheHeaders = [
  { key: 'Cache-Control', value: 'public, max-age=0, s-maxage=30, stale-while-revalidate=30' },
  { key: 'Surrogate-Control', value: 'max-age=30' },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  distDir: process.env.E2E_MOCK_DATA === 'true' ? '.next-e2e-runner' : '.next',
  agentRules: process.env.E2E_MOCK_DATA === 'true' ? false : undefined,
  // next-auth@5.0.0-beta.31 currently exposes type declarations that are
  // incompatible with this project's React/Next versions. Only the EC2 deploy
  // command sets this flag, so local and CI type checks still surface the issue.
  typescript: {
    ignoreBuildErrors: process.env.SKIP_NEXT_TYPECHECK === 'true',
  },
  experimental: {
    agentUpgrade: 'security',
  },
  devIndicators: false,
  turbopack: {
    root: path.resolve(__dirname),
    // The E2E server only needs the request-config alias. Avoid loading the
    // optional native extractor used by the next-intl plugin in this server.
    ...(process.env.E2E_MOCK_DATA === 'true' && {
      resolveAlias: { 'next-intl/config': './src/i18n/request.ts' },
    }),
  },
  async redirects() {
    return [
      { source: '/', destination: '/major', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        missing: [{ type: 'header', key: 'x-api-cache', value: 'no-store' }],
        headers: publicApiCacheHeaders,
      },
      {
        source: '/api/v2/admin/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/admin/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/api/:path*',
        has: [{ type: 'header', key: 'x-api-cache', value: 'no-store' }],
        headers: noStoreHeaders,
      },
      {
        source: '/api/auth/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/api/v2/user/:path*',
        headers: noStoreHeaders,
      },
    ];
  },
};

export default process.env.E2E_MOCK_DATA === 'true'
  ? nextConfig
  : require('next-intl/plugin')('./src/i18n/request.ts')(nextConfig);
