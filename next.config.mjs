/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['sql.js'],
  },
  webpack: (config) => {
    // Prevent large webpack disk cache packs when C: drive space is low
    config.cache = false;
    return config;
  },
};

export default nextConfig;
