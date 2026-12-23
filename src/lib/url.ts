/** 読めない URL は null。URL.canParse は古いブラウザ（Safari 16 など）にないので使わない */
export function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
