/** A short vibration on success, where the device supports it (Android; iOS ignores it). */
export function haptic(ms: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms)
  } catch {
    // Not supported: nothing to do
  }
}
