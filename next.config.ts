import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Preserve the rewrite origin and routing headers across tenant-host navigation.
  skipProxyUrlNormalize: process.env.SAAS_DOMAIN_ROUTING === 'true',
  distDir: process.env.NEXT_DIST_DIR || '.next',
  ...(process.env.E2E_OFFLINE==='true'&&process.env.NODE_ENV!=='production'?{allowedDevOrigins:['tenant-a.nexzekbizhub.test','tenant-b.nexzekbizhub.test','wenlas.example.test']}:{}),
  serverExternalPackages: ['node:sqlite'],
  // Shared build hosts can report more CPUs than their process/thread quota.
  experimental: { cpus: process.env.E2E_OFFLINE==='true'?1:2, ...(process.env.E2E_OFFLINE==='true'?{webpackMemoryOptimizations:true}:{}) },
  images: { ...(process.env.E2E_OFFLINE==='true'&&process.env.NODE_ENV!=='production'?{loader:'custom' as const,loaderFile:'./tests/e2e/offline-image-loader.ts'}:{}),remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }, { protocol: 'https', hostname: '**.supabase.co' }] },
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'www\\.edgedirect2u\\.com' }], destination: 'https://edgedirect2u.com/:path*', permanent: true }];
  },
  turbopack: { root: process.cwd(), rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } } },
  webpack(config,{dev}) {
    // Offline browser fixtures visit many private routes on one small local
    // runner. Avoid retaining/serializing the entire development compiler cache.
    if(dev&&process.env.E2E_OFFLINE==='true')config.cache=false;
    // Run the same CSS loader in-process on hosts that cannot start Turbopack's CSS worker.
    config.module.rules.push({ test: /globals\.css$/, enforce: 'pre', use: ['@tailwindcss/turbopack'] });
    return config;
  },
  async headers() { return [{ source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}, ...(process.env.NODE_ENV==='production'&&process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')?[{key:'Strict-Transport-Security',value:'max-age=31536000'}]:[])] },{source:'/field/:path*',headers:[{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(self)'}]}]; },
};
export default config;
