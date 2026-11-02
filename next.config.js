/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Homepage lifestyle collage only. Product imagery is served from
    // local optimized assets under public/images/products/.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

module.exports = nextConfig;
