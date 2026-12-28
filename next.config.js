/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/resources/landmark",
        destination: "/resources/landmarks",
        permanent: false,
      },
      {
        source: "/resources/landmark/:slug",
        destination: "/resources/landmarks/:slug",
        permanent: false,
      },
      {
        source: "/exams/gate-ar",
        destination: "/exams/gate",
        permanent: true,
      },
      {
        source: "/exams/igbc-ap",
        destination: "/exams/igbc",
        permanent: true,
      },
      {
        source: "/exams/leed-ga-ap",
        destination: "/exams/leed",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/quizzes/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
