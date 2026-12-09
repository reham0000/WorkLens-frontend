/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL || 'http://localhost:4000';

const nextConfig = {
  // The browser calls /api/*, Next.js forwards it to the backend.
  // (Live updates use Socket.IO, which connects straight to the backend on port 4000 — see lib/socket.js.)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
  // `npm run dev` only serves its scripts to localhost by default. Allow the office IP too,
  // so employees can open invite links (http://<server-ip>:3000/join/...) from their own PCs.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS || '192.168.1.206')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};

export default nextConfig;
