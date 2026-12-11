/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  experimental: {
    // ffmpeg-static resolves its binary relative to its own files, so keep it out of the bundle.
    serverComponentsExternalPackages: ["ffmpeg-static"],
    // Make sure the ffmpeg binary, font and music are shipped with the routes that compose videos.
    outputFileTracingIncludes: {
      "/api/orders/[orderId]": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/fonts/**", "./assets/music/**"],
      "/api/preview": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/fonts/**"],
      "/api/replicate/webhook": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/fonts/**", "./assets/music/**"],
    },
  },
};
export default nextConfig;
