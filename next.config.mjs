import { execSync } from "node:child_process"

let commitHash =
  process.env.NEXT_PUBLIC_GIT_COMMIT_SHA?.slice(0, 7) ||
  process.env.COMMIT_REF?.slice(0, 7) ||
  ""
let commitDate = ""

try {
  if (!commitHash) {
    commitHash = execSync("git rev-parse --short HEAD").toString().trim()
  }
  commitDate = execSync("git log -1 --format=%cd --date=format:'%d/%m/%Y %H:%M'").toString().trim()
} catch {
  // Fallback if git is not available in current runtime.
}

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_GIT_COMMIT_SHA: commitHash || "",
    NEXT_PUBLIC_GIT_COMMIT_DATE: commitDate || "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ]
  },
}

export default nextConfig
