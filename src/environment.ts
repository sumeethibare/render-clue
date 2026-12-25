/**
 * Returns `true` when running in a non-production environment according to
 * `process.env.NODE_ENV`.
 *
 * Returns `false` when `NODE_ENV === "production"` or when `process.env.NODE_ENV`
 * is unavailable so unknown runtime environments fail closed and do not emit
 * development diagnostics by accident.
 */
export function isDevelopment(): boolean {
  try {
    const nodeEnv =
      typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
    if (typeof nodeEnv === "string") {
      return nodeEnv !== "production";
    }
  } catch {
    // Ignore restricted global access in sandboxed runtimes.
  }
  return false;
}
