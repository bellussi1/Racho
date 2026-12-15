import '@angular/compiler';

import { describe, expect, it } from 'vitest';

import { routes } from './app.routes';
import { PUBLIC_PAGES } from './app.routes.server';
import { absoluteUrl, faqJsonLd, webApplicationJsonLd } from './core/seo/seo';
import { ogImageFor } from './core/seo/site';
import { DOCS } from './features/content/content';

describe('rotas públicas e SEO', () => {
  it('toda rota pública registrada no router é prerenderizada', () => {
    const publicRoutes = routes
      .map((route) => route.path)
      .filter((path): path is string => !!path && path !== '**');
    expect(new Set(publicRoutes)).toEqual(new Set(PUBLIC_PAGES.filter(Boolean)));
    expect(PUBLIC_PAGES).toContain('');
  });

  it('páginas de conteúdo têm seções e FAQ quando aplicável', () => {
    for (const slug of ['privacidade', 'termos', 'ajuda', 'alternativa-splitwise']) {
      const doc = DOCS[slug];
      if (!doc) throw new Error('Documento ausente: ' + slug);
      expect(doc.sections.length).toBeGreaterThan(0);
      expect(doc.h1.length).toBeGreaterThan(0);
      expect(doc.description.length).toBeGreaterThan(40);
    }
  });

  it('URLs canônicas e JSON-LD de FAQ são absolutos e válidos', () => {
    expect(absoluteUrl('/')).toBe('https://racho.bellussi.dev/');
    expect(absoluteUrl('/dividir-conta/')).toBe('https://racho.bellussi.dev/dividir-conta');
    const jsonLd = faqJsonLd([{ q: 'Pergunta?', a: 'Resposta.' }]);
    expect(jsonLd['@type']).toBe('FAQPage');
    expect(jsonLd.mainEntity[0]?.acceptedAnswer.text).toBe('Resposta.');
    expect(JSON.stringify(jsonLd)).toContain('Pergunta?');
  });

  it('seleciona card social por rota e mantém metadados do app', () => {
    expect(ogImageFor('/')).toBe('og-image.png');
    expect(ogImageFor('/dividir-conta')).toBe('og-calculadoras.png');
    expect(ogImageFor('/dividir-conta-restaurante')).toBe('og-restaurante.png');
    expect(ogImageFor('/calculadora-de-churrasco')).toBe('og-churrasco.png');
    expect(ogImageFor('/dividir-gastos-republica')).toBe('og-casa.png');
    expect(ogImageFor('/dividir-viagem')).toBe('og-viagem.png');
    expect(ogImageFor('/ajuda')).toBe('og-image.png');
    const app = webApplicationJsonLd();
    expect(app['image']).toBe('https://racho.bellussi.dev/og-image.png');
    expect(app['publisher']['name']).toBe('Rachô');
  });
});
