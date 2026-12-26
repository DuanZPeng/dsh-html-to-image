# HTML to image

Renders an HTML/CSS string into a PNG, JPEG or WebP file **inside the Harness process**, with [Takumi](https://github.com/kane50613/takumi). No Chromium, no screenshot service, no extra port.

## What it adds

One agent tool, `render_html_image`, which takes markup and writes an image file, returning its absolute path plus an inline preview.

```html
<div style="display:flex;box-sizing:border-box;width:1200px;height:630px;padding:64px;
     flex-direction:column;justify-content:space-between;
     background:linear-gradient(135deg,#0b1220,#1b2f4d);color:#e6edf7">
  <div style="font-size:26px;color:#9fb3cd">DSH × TAKUMI</div>
  <div style="font-size:82px;font-weight:700">代码写 HTML，直接出图片</div>
  <div style="font-size:24px;color:#cbd5e1">无浏览器 · PNG/JPEG/WebP</div>
</div>
```

Rendered in ~100 ms at 2400×1260 (2x). The second and later renders in the same process are faster still, because Takumi keeps the loaded fonts and glyph cache.

## Parameters

| Name | Type | Default | Meaning |
|---|---|---|---|
| `html` | string, required | — | Complete markup, including `<style>`. Inline styles are the most portable form. |
| `path` | string | timestamped file under `html-images/` | Absolute, or relative to the session working directory. A missing image extension is filled from `format`. |
| `width` / `height` | number | 1200 × 630 | Layout size in **CSS pixels**. |
| `scale` | 1–3 | 2 | Device pixels per CSS pixel; the written raster is `width*scale × height*scale`. |
| `format` | `png` \| `jpeg` \| `webp` | `png` | Raster format. |

## Configuration (optional)

Set on the plugin row in the profile composition:

| Key | Meaning |
|---|---|
| `fontFiles` | Absolute paths of TTF/OTF/WOFF/WOFF2/TTC files to use instead of the system fonts. |
| `width`, `height`, `scale`, `format` | Change the defaults shown above. |
| `outputDir` | Fallback output directory when no session working directory is available. |

## Fonts

No font is bundled. At activation the plugin collects the first fonts it can read:

- Windows: `msyh.ttc`, `msyhbd.ttc`, `simhei.ttf`, `seguiemj.ttf`
- macOS: `PingFang.ttc`, `Hiragino Sans GB.ttc`, `Helvetica.ttc`
- Linux: `NotoSansCJK-Regular.ttc` and the common Noto/DejaVu families

Override with `fontFiles`, or with the semicolon-separated `DSH_HTML_TO_IMAGE_FONTS` environment variable. Only fonts that cover the text draw; when a glyph has no covering font, Takumi logs which segment it could not draw.

## Limits

- CSS support is Takumi's: flexbox, grid, table, float, `<style>`, `@media`, `var()`, `calc()`, gradients, `border-radius`, transforms, `::before`/`::after`. It is narrower than Chrome's.
- No JavaScript execution, no remote `<link>` or `@font-face`; pre-inline assets (base64 images, inline CSS).
- Remote `<img>` URLs are fetched by the renderer — prefer base64 for offline determinism.
- The written raster is capped by `width*scale` and `height*scale` (4096 × 3), and input markup by 2 MB.

## Verified

- Self test on Windows, Node 24, Takumi 2.23.2: 1200×630 @2x → 2400×1260 PNG 145 KB in 98 ms; 1x WebP 35 KB in 90 ms, with Microsoft YaHei and SimHei discovered automatically.
- Tool registration and dispatch inside the Harness: see the installation report for this profile.
