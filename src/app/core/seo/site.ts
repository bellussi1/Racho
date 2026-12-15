/**
 * Origem pública de produção usada em canonical, Open Graph, sitemap e JSON-LD.
 * Domínio racho.bellussi.dev (zona bellussi.dev na Cloudflare).
 */
export const SITE_URL = 'https://racho.bellussi.dev';

export const OG_IMAGE = 'og-image.png';

const OG_IMAGES: Record<string, string> = {
  'dividir-conta': 'og-calculadoras.png',
  'dividir-conta-por-item': 'og-calculadoras.png',
  'dividir-conta-restaurante': 'og-restaurante.png',
  'calculadora-de-churrasco': 'og-churrasco.png',
  'dividir-aluguel': 'og-casa.png',
  'dividir-gastos-casal': 'og-casa.png',
  'dividir-gastos-republica': 'og-casa.png',
  'dividir-viagem': 'og-viagem.png',
};

/** Card social (1200×630) adequado à rota; cards são gerados por scripts/generate-assets.mjs. */
export function ogImageFor(path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return OG_IMAGES[clean] ?? OG_IMAGE;
}

export const TOOL_LINKS = [
  { path: '/dividir-conta', label: 'Dividir conta' },
  { path: '/dividir-conta-restaurante', label: 'Conta de restaurante' },
  { path: '/dividir-conta-por-item', label: 'Dividir conta por item' },
  { path: '/calculadora-de-churrasco', label: 'Calculadora de churrasco' },
] as const;

export const HOUSE_TRAVEL_LINKS = [
  { path: '/dividir-aluguel', label: 'Dividir aluguel' },
  { path: '/dividir-gastos-casal', label: 'Gastos do casal' },
  { path: '/dividir-gastos-republica', label: 'Gastos da república' },
  { path: '/dividir-viagem', label: 'Dividir viagem' },
] as const;

export const COMPANY_LINKS = [
  { path: '/alternativa-splitwise', label: 'Alternativa ao Splitwise' },
  { path: '/ajuda', label: 'Ajuda' },
  { path: '/privacidade', label: 'Privacidade' },
  { path: '/termos', label: 'Termos' },
] as const;
