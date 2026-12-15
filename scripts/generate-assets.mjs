// Gera ícones PWA/favicon PNG e cards Open Graph/Twitter (1200×630) a partir da marca e das ilustrações.
// Uso: pnpm assets
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'public');
const icons = resolve(out, 'icons');
await mkdir(icons, { recursive: true });
const logoTemplate = (await readFile(resolve(out, 'logo.svg'), 'utf8')).trim();

const MARK = `<g fill="#123d31" transform="rotate(-12 28 28)"><circle cx="18" cy="16" r="6"/><circle cx="38" cy="40" r="6"/><rect x="7" y="24" width="42" height="8" rx="4" transform="rotate(-32 28 28)"/></g>`;
const MARK_LIGHT = `<g fill="#123d31" transform="rotate(-12 28 28)"><circle cx="18" cy="16" r="6"/><circle cx="38" cy="40" r="6"/><rect x="7" y="24" width="42" height="8" rx="4" transform="rotate(-32 28 28)"/></g>`;

function markSvg(size, bg, markScale = 1.22) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="${size}" height="${size}">
    <rect width="56" height="56" fill="${bg}"/>
    <g transform="translate(28 28) scale(${markScale}) translate(-28 -28)">${MARK}</g>
  </svg>`;
}

function logoSvg(size) {
  return logoTemplate.replace('<svg ', `<svg width="${size}" height="${size}" `);
}

function icoFromPngs(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

const fontPath = resolve(
  root,
  'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2',
);
const font = (await readFile(fontPath)).toString('base64');

async function svgData(path) {
  const svg = await readFile(resolve(out, path));
  return 'data:image/svg+xml;base64,' + svg.toString('base64');
}

const cards = [
  {
    file: 'og-image.png',
    title: 'Mais rolê, menos conta.',
    highlight: 'conta.',
    subtitle: 'Divida gastos, acerte por Pix e resolva o rolê.',
    footer: 'racho.bellussi.dev · calculadoras grátis e grupos sem cadastro obrigatório',
    art: 'rio.svg',
  },
  {
    file: 'og-calculadoras.png',
    title: 'Divida a conta sem sobra de centavo',
    highlight: 'sem sobra de centavo',
    subtitle: 'Igual, por item, porcentagem ou valores exatos. Grátis e sem cadastro.',
    art: 'illustrations/notinha.svg',
  },
  {
    file: 'og-restaurante.png',
    title: 'Conta de restaurante dividida por item',
    highlight: 'por item',
    subtitle: 'Taxa de 10%, consumo individual e rateio proporcional.',
    art: 'illustrations/restaurante.svg',
  },
  {
    file: 'og-churrasco.png',
    title: 'Calculadora de churrasco',
    highlight: 'churrasco',
    subtitle: 'Carne, bebidas e custo por pessoa na medida certa.',
    art: 'illustrations/churrasco.svg',
  },
  {
    file: 'og-casa.png',
    title: 'Divida aluguel, casa e contas do dia a dia',
    highlight: 'casa e contas',
    subtitle: 'Proporcional à renda, partes iguais ou pesos. Sem planilha.',
    art: 'illustrations/casa.svg',
  },
  {
    file: 'og-viagem.png',
    title: 'Divida a viagem sem perder o rolê',
    highlight: 'sem perder o rolê',
    subtitle: 'Hospedagem, transporte e gastos por pessoa em um só lugar.',
    art: 'illustrations/viagem.svg',
  },
];

function emphasized(title, highlight) {
  if (!highlight || !title.includes(highlight)) return title;
  return title.replace(highlight, `<em>${highlight}</em>`);
}

const browser = await chromium.launch();
try {
  async function renderSvg(svg, size, file) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
      { waitUntil: 'load' },
    );
    const png = await page.screenshot({ ...(file ? { path: file } : {}), omitBackground: true });
    await page.close();
    return png;
  }

  await renderSvg(markSvg(32, '#c1f377'), 32, resolve(icons, 'icon-32.png'));
  await renderSvg(markSvg(96, '#c1f377'), 96, resolve(icons, 'icon-96.png'));
  await renderSvg(markSvg(192, '#c1f377'), 192, resolve(icons, 'icon-192.png'));
  await renderSvg(markSvg(512, '#c1f377'), 512, resolve(icons, 'icon-512.png'));
  await renderSvg(markSvg(180, '#c1f377', 1.15), 180, resolve(out, 'apple-touch-icon.png'));

  const favicon = [];
  for (const size of [16, 32, 48]) {
    const png = await renderSvg(logoSvg(size), size);
    favicon.push({ size, png });
  }
  await writeFile(resolve(out, 'favicon.ico'), icoFromPngs(favicon));

  // Maskable: fundo verde profundo com o logotipo dentro da zona segura (80%).
  const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <rect width="512" height="512" fill="#123d31"/>
    <g transform="translate(146 146) scale(3.93)">
      <rect width="56" height="56" rx="17" fill="#c1f377"/>
      ${MARK_LIGHT}
    </g>
  </svg>`;
  await renderSvg(maskable, 512, resolve(icons, 'icon-maskable-512.png'));

  for (const card of cards) {
    const art = await svgData(card.art);
    const title = emphasized(card.title, card.highlight);
    const fontSize = card.title.length > 38 ? 62 : 76;
    const og = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    await og.setContent(`<!doctype html><html lang="pt-BR"><head><style>
      @font-face{font-family:'PJS';src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 800;font-display:block}
      *{box-sizing:border-box}
      body{margin:0;width:1200px;height:630px;background:#123d31;color:#fff;font-family:'PJS',sans-serif;overflow:hidden;position:relative}
      .glow{position:absolute;width:700px;height:700px;border-radius:50%;background:#c1f377;right:-230px;top:-260px;opacity:.14}
      .glow2{position:absolute;width:420px;height:420px;border-radius:50%;background:#ffa67f;left:-200px;bottom:-230px;opacity:.12}
      .wrap{position:relative;padding:60px 72px;height:100%;display:flex;flex-direction:column;justify-content:space-between}
      .brand{display:flex;align-items:center;gap:14px;font-size:42px;font-weight:850;letter-spacing:-.07em}
      h1{font-size:${fontSize}px;line-height:1.02;letter-spacing:-.065em;margin:0;font-weight:800;max-width:660px}
      h1 em{font-style:normal;color:#c1f377}
      p{margin:20px 0 0;font-size:25px;line-height:1.32;color:#cfe3d8;font-weight:500;letter-spacing:-.02em;max-width:580px}
      .foot{font-size:19px;color:#cfe3d8;font-weight:550}
      .art{position:absolute;right:44px;top:138px;width:388px;height:auto;filter:drop-shadow(0 28px 40px rgba(0,0,0,.28))}
      .badge{position:absolute;right:72px;top:76px;font-size:19px;font-weight:650;color:#cfe3d8;letter-spacing:-.01em}
    </style></head><body>
      <div class="glow"></div><div class="glow2"></div>
      <div class="wrap">
        <div class="brand">
          <svg width="50" height="50" viewBox="0 0 56 56"><rect width="56" height="56" rx="17" fill="#c1f377"/>${MARK}</svg>
          rachô
        </div>
        <div>
          <h1>${title}</h1>
          <p>${card.subtitle}</p>
        </div>
        <div class="foot">${(card.footer ?? card.subtitle) ? 'racho.bellussi.dev · grátis, sem anúncios' : ''}</div>
      </div>
      <span class="badge">calculadoras e grupos</span>
      <img class="art" src="${art}" alt=""/>
    </body></html>`);
    await og.evaluate(() => document.fonts.ready);
    await og.screenshot({ path: resolve(out, card.file) });
    await og.close();
  }
} finally {
  await browser.close();
}
console.log(`Assets gerados em public/ e public/icons/ (${cards.length} cards OG).`);
