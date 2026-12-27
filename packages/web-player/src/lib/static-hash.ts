// Browsers percent-encode location.hash, so slugs with spaces or accents must be decoded to match.
export function decodeHashPath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
