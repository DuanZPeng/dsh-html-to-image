import fs from 'node:fs'
import path from 'node:path'

/**
 * Candidate system fonts, most specific first. Takumi parses TTF/OTF/WOFF/WOFF2 bytes,
 * including collections (.ttc) such as Microsoft YaHei and PingFang, so a host machine
 * normally needs no bundled font file.
 */
function systemCandidates() {
  if (process.platform === 'win32') {
    const root = process.env.WINDIR || 'C:/Windows'
    return [
      `${root}/Fonts/msyh.ttc`, // Microsoft YaHei
      `${root}/Fonts/msyhbd.ttc`,
      `${root}/Fonts/simhei.ttf`, // SimHei
      `${root}/Fonts/msyh.ttf`,
      `${root}/Fonts/seguiemj.ttf`, // Segoe UI Emoji
    ]
  }
  if (process.platform === 'darwin') {
    return [
      '/System/Library/Fonts/PingFang.ttc',
      '/System/Library/Fonts/Hiragino Sans GB.ttc',
      '/System/Library/Fonts/Helvetica.ttc',
      '/System/Library/Fonts/Apple Color Emoji.ttc',
    ]
  }
  return [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc',
  ]
}

function familyOf(file) {
  const base = path.basename(file).toLowerCase()
  if (base.startsWith('msyh')) return 'Microsoft YaHei'
  if (base.startsWith('simhei')) return 'SimHei'
  if (base.startsWith('simsun')) return 'SimSun'
  if (base.startsWith('pingfang')) return 'PingFang SC'
  if (base.startsWith('hiragino')) return 'Hiragino Sans GB'
  if (base.startsWith('notosanscjk') || base.startsWith('noto')) return 'Noto Sans CJK SC'
  if (base.startsWith('seguiemj') || base.includes('emoji')) return 'Segoe UI Emoji'
  if (base.startsWith('dejavu')) return 'DejaVu Sans'
  return path.basename(file, path.extname(file))
}

function weightOf(file) {
  return /bd|bold|semibold/i.test(path.basename(file)) ? 700 : 400
}

/**
 * Resolve the font descriptors handed to Takumi on every render.
 * Order: explicit `fontFiles` from the plugin config, then DSH_HTML_TO_IMAGE_FONTS
 * (semicolon separated), then the platform's system fonts.
 */
export function resolveFonts(configured) {
  const explicit = Array.isArray(configured) ? configured.filter((entry) => typeof entry === 'string' && entry.trim()) : []
  const env = typeof process.env.DSH_HTML_TO_IMAGE_FONTS === 'string'
    ? process.env.DSH_HTML_TO_IMAGE_FONTS.split(';').map((entry) => entry.trim()).filter(Boolean)
    : []
  const files = explicit.length ? explicit : env.length ? env : systemCandidates()

  const fonts = []
  for (const file of files) {
    try {
      const data = fs.readFileSync(file)
      fonts.push({ name: familyOf(file), data, weight: weightOf(file), style: 'normal' })
    } catch {
      // A missing candidate is expected: keep looking down the list.
    }
  }
  return fonts
}

export function fontSummary(fonts) {
  const names = [...new Set(fonts.map((font) => `${font.name} ${font.weight}`))]
  return names.length ? names.join(', ') : null
}
