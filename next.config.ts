import type { NextConfig } from "next";
import { isSiteIndexable } from './lib/site-url'
import { privatePagePaths } from './lib/seo'

function getSupabaseHostname() {
  if (!process.env.SUPABASE_URL) {
    return undefined;
  }

  try {
    return new URL(process.env.SUPABASE_URL).hostname;
  } catch {
    return undefined;
  }
}

const supabaseHostname = getSupabaseHostname();
const storageHostname = process.env.AWS_ENDPOINT_URL_S3 ? new URL(process.env.AWS_ENDPOINT_URL_S3).hostname : undefined;

const nextConfig: NextConfig = {
  async headers() {
    const paths = isSiteIndexable()
      ? privatePagePaths.map((path) => `${path}/:path*`)
      : ['/:path*']

    const security = {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    }

    return [security, ...paths.map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }))]
  },
  logging: {
    incomingRequests: { ignore: [/\/api\/v1\/auth\/google\/callback/] },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  images: {
    unoptimized: true,
    remotePatterns: [supabaseHostname, storageHostname].filter((host): host is string => !!host)
      .map((hostname) => ({ protocol: 'https' as const, hostname })),
  },
};

export default nextConfig;
