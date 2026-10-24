export const THING_IMAGE_MAX_EDGE = 1600
export const THING_IMAGE_JPEG_QUALITY = 0.85

/** Longest-edge resize used before a thing cover is stored as JPEG. */
export function thingImageSize(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height) || 1
  const scale = Math.min(1, THING_IMAGE_MAX_EDGE / longest)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}
