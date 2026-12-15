import { type Routes } from '@angular/router';

import { HomeComponent } from './home/home.component';

export const routes: Routes = [
  {
    path: '',
    component: HomeComponent,
    data: { title: 'Rachô — Divida contas com amigos sem dor de cabeça' },
  },
  {
    path: 'dividir-conta',
    loadComponent: () =>
      import('./public/equal-split.component').then((m) => m.EqualSplitComponent),
  },
  {
    path: 'dividir-conta-restaurante',
    loadComponent: () => import('./public/item-split.component').then((m) => m.ItemSplitComponent),
    data: { variant: 'restaurante' },
  },
  {
    path: 'dividir-conta-por-item',
    loadComponent: () => import('./public/item-split.component').then((m) => m.ItemSplitComponent),
    data: { variant: 'item' },
  },
  {
    path: 'calculadora-de-churrasco',
    loadComponent: () => import('./public/churrasco.component').then((m) => m.ChurrascoComponent),
  },
  {
    path: 'dividir-aluguel',
    loadComponent: () =>
      import('./public/house-split.component').then((m) => m.HouseSplitComponent),
    data: { variant: 'aluguel' },
  },
  {
    path: 'dividir-gastos-casal',
    loadComponent: () =>
      import('./public/house-split.component').then((m) => m.HouseSplitComponent),
    data: { variant: 'casal' },
  },
  {
    path: 'dividir-gastos-republica',
    loadComponent: () =>
      import('./public/house-split.component').then((m) => m.HouseSplitComponent),
    data: { variant: 'republica' },
  },
  {
    path: 'dividir-viagem',
    loadComponent: () => import('./public/travel.component').then((m) => m.TravelComponent),
  },
  {
    path: 'alternativa-splitwise',
    loadComponent: () =>
      import('./public/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'alternativa-splitwise' },
  },
  {
    path: 'privacidade',
    loadComponent: () =>
      import('./public/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'privacidade' },
  },
  {
    path: 'termos',
    loadComponent: () =>
      import('./public/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'termos' },
  },
  {
    path: 'ajuda',
    loadComponent: () =>
      import('./public/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'ajuda' },
  },
  { path: '**', redirectTo: '' },
];
