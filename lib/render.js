import { render } from 'takumi-js'

export const FORMATS = ['png', 'jpeg', 'webp']

export const MEDIA_TYPES = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

export const EXTENSIONS = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
}

/**
 * Render markup with Takumi.
 *
 * `width` and `height` are CSS pixels of the design; Takumi lays out in that viewport and
 * rasters at `scale` device pixels per CSS pixel, so the emitted raster is width*scale by
 * height*scale. (Takumi's own `devicePixelRatio` option divides the given size into the
 * layout viewport, which is why the size passed below is pre-multiplied.)
 */
export async function renderHtmlImage({ html, width, height, scale, format, fonts }) {
  const startedAt = Date.now()
  const data = await render(html, {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
    devicePixelRatio: scale,
    fonts,
    format,
  })
  return {
    data: Buffer.from(data),
    mediaType: MEDIA_TYPES[format],
    rasterWidth: Math.round(width * scale),
    rasterHeight: Math.round(height * scale),
    ms: Date.now() - startedAt,
  }
}
