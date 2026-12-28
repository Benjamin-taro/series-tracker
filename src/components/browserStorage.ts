/** Cookie を止めた環境などでは、localStorage に触るだけで例外になる */
export function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
