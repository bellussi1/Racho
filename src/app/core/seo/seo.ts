import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { OG_IMAGE, ogImageFor, SITE_URL } from './site';

export interface SeoInput {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: string;
  jsonLd?: unknown[];
}

export interface Faq {
  q: string;
  a: string;
}

export function absoluteUrl(path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean ? SITE_URL + '/' + clean : SITE_URL + '/';
}

export function faqJsonLd(items: Faq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function webApplicationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Rachô',
    url: SITE_URL + '/',
    description:
      'Aplicativo brasileiro para dividir despesas entre amigos, casais e colegas, com rateio por item, acertos por Pix e funcionamento offline.',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    inLanguage: 'pt-BR',
    image: SITE_URL + '/' + OG_IMAGE,
    publisher: { '@type': 'Organization', name: 'Rachô', url: SITE_URL + '/' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    featureList: [
      'Divisão igual, por valores, porcentagem, pesos e por item',
      'Saldos e sugestões de acerto',
      'Pix Copia e Cola e QR Code gerados localmente',
      'Funcionamento offline com dados salvos no navegador',
      'Importação de CSV do Splitwise, exportação e backup JSON',
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Rachô',
    url: SITE_URL + '/',
    inLanguage: 'pt-BR',
    description:
      'Aplicativo brasileiro para dividir despesas entre amigos, casais e colegas, com calculadoras públicas, acertos por Pix e funcionamento offline.',
  };
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Rachô',
    url: SITE_URL + '/',
    logo: SITE_URL + '/logo.svg',
  };
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly doc = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  apply(seo: SeoInput) {
    const url = absoluteUrl(seo.path);
    const image = SITE_URL + '/' + (seo.image ?? ogImageFor(seo.path));
    const imageAlt = seo.title + ' - Rachô';
    this.title.setTitle(seo.title);
    this.meta.updateTag({ name: 'description', content: seo.description });
    this.meta.updateTag({
      name: 'robots',
      content: 'index,follow,max-image-preview:large,max-snippet:-1',
    });
    this.meta.updateTag({ property: 'og:title', content: seo.title });
    this.meta.updateTag({ property: 'og:description', content: seo.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:type', content: seo.type ?? 'website' });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:image:width', content: '1200' });
    this.meta.updateTag({ property: 'og:image:height', content: '630' });
    this.meta.updateTag({ property: 'og:image:type', content: 'image/png' });
    this.meta.updateTag({ property: 'og:image:alt', content: imageAlt });
    this.meta.updateTag({ property: 'og:locale', content: 'pt_BR' });
    this.meta.updateTag({ property: 'og:site_name', content: 'Rachô' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: seo.title });
    this.meta.updateTag({ name: 'twitter:description', content: seo.description });
    this.meta.updateTag({ name: 'twitter:image', content: image });
    this.meta.updateTag({ name: 'twitter:image:alt', content: imageAlt });

    const head = this.doc.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', url);

    head.querySelectorAll('script[data-racho-jsonld]').forEach((node) => node.remove());
    for (const item of seo.jsonLd ?? []) {
      const script = this.doc.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-racho-jsonld', '');
      script.textContent = JSON.stringify(item).replace(/</g, '\\u003c');
      head.appendChild(script);
    }
  }
}
