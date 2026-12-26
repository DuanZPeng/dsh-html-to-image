import fs from 'node:fs/promises'
import path from 'node:path'
import { resolveFonts, fontSummary } from './lib/fonts.js'
import { renderHtmlImage, FORMATS, EXTENSIONS } from './lib/render.js'

export const inject = ['tools']

const MAX_HTML_BYTES = 2 * 1024 * 1024
const KNOWN_EXTENSION = /\.(png|jpe?g|webp|gif)$/i

function clampInt(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

async function baseDirectory(ctx, exec, configured) {
  const hostCwd = exec?.parent?.host?.cwd
  if (typeof hostCwd === 'string' && hostCwd) return hostCwd
  const working = ctx.get?.('workingDirectory')
  if (working && typeof working.ensure === 'function' && exec?.agent) {
    try {
      const directory = await working.ensure(exec.agent, exec.signal)
      if (typeof directory === 'string' && directory) return directory
    } catch {
      // Fall through to the remaining candidates.
    }
  }
  if (typeof working?.defaultDirectory === 'string' && working.defaultDirectory) return working.defaultDirectory
  return configured || process.cwd()
}

async function outputPath(ctx, exec, configured, requested, format) {
  const extension = EXTENSIONS[format]
  const base = await baseDirectory(ctx, exec, configured)
  if (typeof requested === 'string' && requested.trim()) {
    const target = requested.trim()
    const resolved = path.isAbsolute(target) ? target : path.join(base, target)
    return KNOWN_EXTENSION.test(resolved) ? resolved : resolved + extension
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  return path.join(base, 'html-images', `html-image-${stamp}${extension}`)
}

export function apply(ctx, config = {}) {
  const fonts = resolveFonts(config?.fontFiles)
  const defaults = {
    width: clampInt(config?.width, 64, 4096, 1200),
    height: clampInt(config?.height, 64, 4096, 630),
    scale: clampInt(config?.scale, 1, 3, 2),
    format: FORMATS.includes(config?.format) ? config.format : 'png',
    outputDir: typeof config?.outputDir === 'string' && config.outputDir.trim() ? config.outputDir.trim() : null,
  }

  if (!fonts.length) {
    console.warn('[html-to-image] no font file found; CJK text will not draw until `fontFiles` or DSH_HTML_TO_IMAGE_FONTS is set')
  }

  const tool = {
    name: 'render_html_image',
    description:
      'Render an HTML/CSS string into an image file with Takumi, in-process and without a browser. '
      + 'Flexbox, grid, table and float layout, `<style>` blocks, `@media`, `var()`, `calc()`, gradients and border-radius are supported; '
      + 'scripts, remote `<link>` and `@font-face` are not. Returns the written path and an inline preview.',
    parameters: {
      type: 'object',
      properties: {
        html: {
          type: 'string',
          description: 'Complete HTML markup, including any `<style>` CSS. Inline styles are the most portable form.',
        },
        path: {
          type: 'string',
          description: 'Output file path, absolute or relative to the session working directory. '
            + 'A missing image extension is filled from `format`; with no path, a timestamped file under `html-images/` is written.',
        },
        width: {
          type: 'number',
          minimum: 64,
          maximum: 4096,
          description: `Layout width in CSS pixels. Default ${defaults.width}.`,
        },
        height: {
          type: 'number',
          minimum: 64,
          maximum: 4096,
          description: `Layout height in CSS pixels. Default ${defaults.height}.`,
        },
        scale: {
          type: 'number',
          minimum: 1,
          maximum: 3,
          description: `Device pixels per CSS pixel; the written raster is width*scale by height*scale. Default ${defaults.scale}.`,
        },
        format: {
          type: 'string',
          enum: FORMATS,
          description: `Raster format. Default ${defaults.format}.`,
        },
      },
      required: ['html'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Absolute path of the written image.' },
          format: { type: 'string' },
          width: { type: 'number', description: 'Layout width in CSS pixels.' },
          height: { type: 'number', description: 'Layout height in CSS pixels.' },
          rasterWidth: { type: 'number', description: 'Written width in device pixels.' },
          rasterHeight: { type: 'number', description: 'Written height in device pixels.' },
          bytes: { type: 'number' },
          ms: { type: 'number' },
          fonts: { type: 'string', description: 'Font families used, or null when none was found.' },
          attachment: {
            type: 'object',
            description: 'Inline preview of the written image.',
            properties: {
              attachmentId: { type: 'string' },
              mediaType: { type: 'string' },
              bytes: { type: 'number' },
              width: { type: 'number' },
              height: { type: 'number' },
              name: { type: 'string' },
            },
            additionalProperties: false,
          },
        },
        required: ['path', 'format', 'width', 'height', 'rasterWidth', 'rasterHeight', 'bytes', 'ms'],
        additionalProperties: false,
      },
      render(args, value) {
        const lines = [
          `${String(value.format).toUpperCase()} ${value.rasterWidth}×${value.rasterHeight} · ${Math.round(value.bytes / 1024)} KB · ${value.ms} ms`,
          value.path,
        ]
        if (value.fonts) lines.push(`fonts: ${value.fonts}`)
        else lines.push('fonts: none found — set `fontFiles` in the plugin config or DSH_HTML_TO_IMAGE_FONTS')
        const blocks = [{ type: 'text', text: lines.join('\n') }]
        if (value.attachment) blocks.push({ type: 'image', attachment: value.attachment })
        return blocks
      },
    },
    timeoutMs: 60_000,
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Expected an argument object.')
      if (typeof args.html !== 'string' || !args.html.trim()) throw new Error('`html` must be a non-empty HTML string.')
      if (Buffer.byteLength(args.html) > MAX_HTML_BYTES) throw new Error('`html` exceeds the 2 MB limit.')
      if (args.format !== undefined && !FORMATS.includes(args.format)) {
        throw new Error(`\`format\` must be one of ${FORMATS.join(', ')}.`)
      }

      const width = clampInt(args.width, 64, 4096, defaults.width)
      const height = clampInt(args.height, 64, 4096, defaults.height)
      const scale = clampInt(args.scale, 1, 3, defaults.scale)
      const format = args.format ?? defaults.format

      const startedAt = Date.now()
      const rendered = await renderHtmlImage({ html: args.html, width, height, scale, format, fonts })

      const target = await outputPath(ctx, exec, defaults.outputDir, args.path, format)
      await fs.mkdir(path.dirname(target), { recursive: true })
      await fs.writeFile(target, rendered.data)

      let attachment
      const attachments = ctx.get?.('attachments')
      if (typeof attachments?.saveImage === 'function') {
        try {
          const ref = await attachments.saveImage({
            data: rendered.data,
            mediaType: rendered.mediaType,
            name: path.basename(target),
          })
          attachment = {
            attachmentId: ref.attachmentId,
            mediaType: ref.mediaType,
            bytes: ref.bytes,
            width: ref.width,
            height: ref.height,
            name: ref.name,
          }
        } catch {
          // The written file is the deliverable; an inline preview is optional.
        }
      }

      return {
        path: target,
        format,
        width,
        height,
        rasterWidth: rendered.rasterWidth,
        rasterHeight: rendered.rasterHeight,
        bytes: rendered.data.length,
        ms: Date.now() - startedAt,
        fonts: fontSummary(fonts),
        ...(attachment ? { attachment } : {}),
      }
    },
  }

  ctx.effect(() => ctx.tools.register(tool))
}
