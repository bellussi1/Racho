import { RenderMode, type ServerRoute } from '@angular/ssr';

export const PUBLIC_PAGES = [
  '',
  'dividir-conta',
  'dividir-conta-restaurante',
  'dividir-conta-por-item',
  'calculadora-de-churrasco',
  'dividir-aluguel',
  'dividir-gastos-casal',
  'dividir-gastos-republica',
  'dividir-viagem',
  'alternativa-splitwise',
  'privacidade',
  'termos',
  'ajuda',
];

export const serverRoutes: ServerRoute[] = [
  ...PUBLIC_PAGES.map((path): ServerRoute => ({ path, renderMode: RenderMode.Prerender })),
  { path: '**', renderMode: RenderMode.Client },
];
