/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['sql.js'],
    outputFileTracingIncludes: {
      '/api/**': ['./node_modules/sql.js/dist/sql-wasm.wasm'],
    },
  },
  webpack: (config, { dev }) => {
    // Prevent large webpack disk cache packs in dev when local disk space is low
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
