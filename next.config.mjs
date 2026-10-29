/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  experimental: {
    instrumentationHook: true,
    serverActions: { bodySizeLimit: "5mb" },
    serverComponentsExternalPackages: ["@electric-sql/pglite", "pg"],
  },
};
export default nextConfig;
