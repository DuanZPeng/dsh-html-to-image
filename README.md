# dsh-html-to-image

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle that renders **HTML/CSS to images** inside the Harness process with [Takumi](https://github.com/kane50613/takumi) — no headless browser, no screenshot service.

It registers one agent tool:

```
render_html_image({ html, path?, width?, height?, scale?, format? })
```

and returns the absolute path of the written PNG/JPEG/WebP plus an inline preview.

## Install

**Plugins → Add plugin → local directory**, pointing at this repository; or from the profile:

```
plugin_manager(action: "install_bundle", target: "/absolute/path/to/dsh-html-to-image")
```

Requires DSH `^0.3.0-rc.5` and Node 20+. `takumi-js` is installed as a dependency; it ships a prebuilt native binding for Windows x64/ARM64, macOS and Linux (glibc/musl).

## Usage

```json
{
  "html": "<div style=\"display:flex;width:1200px;height:630px;padding:64px;background:linear-gradient(135deg,#0b1220,#1b2f4d);color:#e6edf7;font-size:72px;font-weight:700\">代码写 HTML，直接出图片</div>",
  "path": "cover.png",
  "scale": 2
}
```

| Parameter | Default | Notes |
|---|---|---|
| `html` | required | Markup plus any `<style>`; inline styles are the most portable form |
| `path` | `html-images/html-image-<stamp>.png` | Absolute, or relative to the session working directory |
| `width` / `height` | 1200 × 630 | CSS pixels |
| `scale` | 2 | 1–3; the raster is `width*scale × height*scale` |
| `format` | `png` | `png`, `jpeg`, `webp` |

Each render is ~10 ms warm and ~100 ms cold on a 1200×630 card at 2x.

## Fonts

Nothing is bundled. At activation the plugin picks the first readable system fonts:

- Windows `msyh.ttc`, `msyhbd.ttc`, `simhei.ttf`, `seguiemj.ttf`
- macOS `PingFang.ttc`, `Hiragino Sans GB.ttc`
- Linux `NotoSansCJK-Regular.ttc`, Noto/DejaVu families

Override per installation with `fontFiles` (absolute paths) or `DSH_HTML_TO_IMAGE_FONTS` (semicolon separated).

## Configuration

Optional row config:

```yaml
- id: html-to-image
  name: dsh-html-to-image
  config:
    fontFiles: ["C:/path/to/MyFont.ttf"]
    width: 1200
    height: 630
    scale: 2
    format: png
    outputDir: "E:/images"
```

## Limits

- Takumi implements a subset of browser CSS — flexbox, grid, table, float, `<style>`, `@media`, `var()`, `calc()`, gradients, transforms — narrower than Chrome.
- No JavaScript, no remote `<link>`/`@font-face`; pre-inline assets as base64.
- Markup is capped at 2 MB.

## Development

```bash
npm install
npm run self-test      # writes out/self-test.png and out/self-test.webp
```

`lib/fonts.js` resolves fonts, `lib/render.js` calls Takumi, `index.js` registers the tool.

## License

MIT. Takumi is MIT / Apache-2.0.
