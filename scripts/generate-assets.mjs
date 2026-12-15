// Gera ícones PWA, apple-touch-icon e imagem Open Graph a partir da marca do Rachô.
// Uso: node scripts/generate-assets.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'public');
const icons = resolve(out, 'icons');
await mkdir(icons, { recursive: true });

const MARK = `<g fill="#123d31" transform="rotate(-12 28 28)"><circle cx="18" cy="16" r="6"/><circle cx="38" cy="40" r="6"/><rect x="7" y="24" width="42" height="8" rx="4" transform="rotate(-32 28 28)"/></g>`;
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect width="56" height="56" rx="17" fill="#c1f377"/>${MARK}</svg>`;

function markSvg(size, bg, markScale = 1.22) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="${size}" height="${size}">
    <rect width="56" height="56" fill="${bg}"/>
    <g transform="translate(28 28) scale(${markScale}) translate(-28 -28)">${MARK}</g>
  </svg>`;
}

const fontPath = resolve(
  root,
  'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2',
);
const font = (await readFile(fontPath)).toString('base64');

const browser = await chromium.launch();
try {
  async function renderSvg(svg, size, file) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
      { waitUntil: 'load' },
    );
    await page.screenshot({ path: file, omitBackground: true });
    await page.close();
  }

  await renderSvg(markSvg(192, '#c1f377'), 192, resolve(icons, 'icon-192.png'));
  await renderSvg(markSvg(512, '#c1f377'), 512, resolve(icons, 'icon-512.png'));
  await renderSvg(markSvg(180, '#c1f377', 1.15), 180, resolve(out, 'apple-touch-icon.png'));
  // Maskable: fundo verde profundo com o logotipo dentro da zona segura (80%).
  const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <rect width="512" height="512" fill="#123d31"/>
    <g transform="translate(146 146) scale(3.93)">
      <rect width="56" height="56" rx="17" fill="#c1f377"/>
      ${MARK}
    </g>
  </svg>`;
  await renderSvg(maskable, 512, resolve(icons, 'icon-maskable-512.png'));

  // Open Graph 1200x630
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await og.setContent(`<!doctype html><html lang="pt-BR"><head><style>
    @font-face{font-family:'PJS';src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 800;font-display:block}
    *{box-sizing:border-box}
    body{margin:0;width:1200px;height:630px;background:#123d31;color:#fff;font-family:'PJS',sans-serif;overflow:hidden;position:relative}
    .glow{position:absolute;width:620px;height:620px;border-radius:50%;background:#c1f377;right:-180px;top:-210px;opacity:.16}
    .glow2{position:absolute;width:360px;height:360px;border-radius:50%;background:#c1f377;left:-140px;bottom:-180px;opacity:.1}
    .wrap{position:relative;padding:64px 72px;height:100%;display:flex;flex-direction:column;justify-content:space-between}
    .brand{display:flex;align-items:center;gap:14px;font-size:44px;font-weight:850;letter-spacing:-.07em}
    h1{font-size:86px;line-height:1.02;letter-spacing:-.065em;margin:0;font-weight:800;max-width:640px}
    h1 em{font-style:normal;color:#c1f377}
    p{margin:18px 0 0;font-size:26px;color:#cfe3d8;font-weight:500;letter-spacing:-.02em}
    .ticket{position:absolute;right:70px;top:188px;width:330px;background:#fff;color:#123d31;border-radius:28px;padding:30px 28px;transform:rotate(-5deg);box-shadow:0 30px 60px rgba(0,0,0,.32)}
    .ticket small{display:block;font-size:17px;color:#5c7168;font-weight:650}
    .ticket strong{display:block;font-size:46px;letter-spacing:-.05em;margin:6px 0 20px}
    .ticket .cut{border-top:2px dashed #d8e3dc;padding-top:18px;display:flex;align-items:center;justify-content:space-between;font-size:19px;font-weight:750}
    .dots{display:flex}
    .dots i{width:32px;height:32px;border-radius:50%;border:2px solid #fff;margin-right:-8px;background:#d3befc}
    .dots i:nth-child(2){background:#ffa67f}.dots i:nth-child(3){background:#8bdcd9}.dots i:nth-child(4){background:#c1f377}
    .foot{font-size:20px;color:#cfe3d8;font-weight:550}
  </style></head><body>
    <div class="glow"></div><div class="glow2"></div>
    <div class="wrap">
      <div class="brand">
        <svg width="52" height="52" viewBox="0 0 56 56"><rect width="56" height="56" rx="17" fill="#c1f377"/>${MARK}</svg>
        rachô
      </div>
      <div>
        <h1>Mais rolê,<br/>menos <em>conta.</em></h1>
        <p>Divida gastos, acerte por Pix e resolva o rolê.</p>
      </div>
      <div class="foot">rachô.app.br — calculadoras grátis e grupos sem cadastro obrigatório</div>
    </div>
    <div class="ticket">
      <small>Dia de praia</small>
      <strong>R$ 180,00</strong>
      <div class="cut"><div class="dots"><i></i><i></i><i></i><i></i></div>R$ 45 cada</div>
    </div>
  </body></html>`);
  await og.evaluate(() => document.fonts.ready);
  await og.screenshot({ path: resolve(out, 'og-image.png') });
  await og.close();
} finally {
  await browser.close();
}
console.log('Assets gerados em public/ e public/icons/.');
