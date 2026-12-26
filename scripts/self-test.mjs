import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveFonts, fontSummary } from '../lib/fonts.js'
import { renderHtmlImage } from '../lib/render.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(here, '..', 'out')
await fs.mkdir(outDir, { recursive: true })

const fonts = resolveFonts()
console.log('fonts:', fontSummary(fonts) ?? 'none found')

const html = `<div style="display:flex;box-sizing:border-box;width:1200px;height:630px;padding:64px 72px;
  flex-direction:column;justify-content:space-between;
  background:linear-gradient(135deg,#0b1220 0%,#16233b 55%,#1b2f4d 100%);
  font-family:'Microsoft YaHei';color:#e6edf7">
  <div style="display:flex;align-items:center;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:14px;font-size:26px;letter-spacing:2px;color:#9fb3cd">
      <span style="width:14px;height:14px;border-radius:7px;background:#5eead4"></span>DSH × TAKUMI</div>
    <div style="font-size:22px;color:#7dd3fc;border:1px solid rgba(125,211,252,.45);border-radius:999px;padding:8px 20px">HTML → PNG</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:20px">
    <div style="font-size:82px;font-weight:700;line-height:1.15;letter-spacing:-1px">代码写 HTML</div>
    <div style="font-size:82px;font-weight:700;line-height:1.15;letter-spacing:-1px;color:#5eead4">直接出图片</div>
    <div style="font-size:28px;color:#a9bcd4;margin-top:4px">无浏览器 · 纯 HTML/CSS · 输出 PNG/JPEG/WebP</div>
  </div>
  <div style="display:flex;align-items:center;gap:16px;padding:18px 24px;border-radius:14px;
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:24px;color:#cbd5e1">
    <span style="color:#5eead4;font-size:22px">JS</span>render_html_image({ html, width, height, scale })</div>
</div>`

for (const [format, scale] of [['png', 2], ['webp', 1]]) {
  const rendered = await renderHtmlImage({ html, width: 1200, height: 630, scale, format, fonts })
  const target = path.join(outDir, `self-test.${format === 'jpeg' ? 'jpg' : format}`)
  await fs.writeFile(target, rendered.data)
  console.log(`${format}: ${rendered.rasterWidth}×${rendered.rasterHeight} · ${Math.round(rendered.data.length / 1024)} KB · ${rendered.ms} ms → ${target}`)
}
