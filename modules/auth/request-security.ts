export type MutationOriginResult = { ok: true } | { ok: false; status: number; error: string }

function addOrigin(set: Set<string>, raw: string | undefined) {
  if (!raw) return
  try {
    set.add(new URL(raw).origin)
  } catch {
    // ignore malformed url
  }
}

export function validateMutationOrigin(
  request: Request,
  options?: { appUrl?: string },
): MutationOriginResult {
  const origin = request.headers.get("origin")
  if (!origin) {
    return { ok: false, status: 403, error: "Missing origin header" }
  }

  const allowedOrigins = new Set<string>()
  addOrigin(allowedOrigins, options?.appUrl)
  addOrigin(allowedOrigins, process.env.APP_URL)
  addOrigin(allowedOrigins, process.env.NEXT_PUBLIC_APP_URL)
  // Netlify runtime/deploy origins
  addOrigin(allowedOrigins, process.env.URL)
  addOrigin(allowedOrigins, process.env.DEPLOY_PRIME_URL)
  addOrigin(allowedOrigins, process.env.DEPLOY_URL)

  const isProduction = process.env.NODE_ENV === "production"
  if (!isProduction) {
    allowedOrigins.add("http://localhost:3000")
    allowedOrigins.add("http://127.0.0.1:3000")
  }

  let requestOrigin: string
  try {
    requestOrigin = new URL(origin).origin
  } catch {
    return { ok: false, status: 403, error: "Invalid origin header" }
  }

  if (allowedOrigins.has(requestOrigin)) {
    return { ok: true }
  }

  return { ok: false, status: 403, error: "Cross-origin mutation request rejected" }
}

export function isSessionMutationOriginAllowed(request: Request): boolean {
  const origin = request.headers.get("origin")
  return !origin || origin === new URL(request.url).origin || validateMutationOrigin(request).ok
}
