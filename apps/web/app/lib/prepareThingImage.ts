import { THING_IMAGE_JPEG_QUALITY, thingImageSize } from '@total-recall/domain/thingImage'

/**
 * Resize a picked photo so Storage holds a JPEG instead of a full camera original.
 * Throws when the browser cannot decode the file (some HEIC photos).
 */
export async function prepareThingImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image could not be read. Try a JPEG or PNG.')
  }
  try {
    const { width, height } = thingImageSize(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not prepare the image.')
    ctx.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', THING_IMAGE_JPEG_QUALITY)
    })
    if (!blob) throw new Error('Could not prepare the image.')
    return blob
  } finally {
    bitmap.close()
  }
}
