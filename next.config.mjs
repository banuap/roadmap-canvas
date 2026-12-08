/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack(config, { isServer }) {
    // Use Node's built-in SQLite at runtime instead of bundling it.
    if (isServer) config.externals = [...(config.externals || []), { "node:sqlite": "commonjs node:sqlite" }];
    return config;
  },
};
export default nextConfig;
