/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parse loads pdf.js and its worker at runtime; bundling it breaks that.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
  // pdf.js loads "./pdf.worker.mjs" with a dynamic import that file tracing can't see,
  // so Vercel would deploy the route without it. Covers pnpm and npm layouts.
  outputFileTracingIncludes: {
    "/api/extract-file": [
      "./node_modules/.pnpm/pdfjs-dist@*/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdf-parse/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
    ],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
