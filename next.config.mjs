/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { dev }) => {
    // Prevent large webpack disk cache packs in dev when local disk space is low
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
