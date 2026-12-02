/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parse loads pdf.js and its worker at runtime; bundling it breaks that.
  // The pdf.js worker and @napi-rs/canvas are pulled into the trace by the
  // "pdf-parse/worker" import in app/api/extract-file/route.ts. Don't add
  // outputFileTracingIncludes for them: with pnpm those paths go through symlinked
  // folders, and Vercel rejects the function ("files in symlinked directories").
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
