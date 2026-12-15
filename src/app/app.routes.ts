import { type Routes } from '@angular/router';

import { AppShellComponent } from './layouts/app-shell/app-shell.component';

export const routes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    data: { title: 'Rachô — Divida contas com amigos sem dor de cabeça' },
  },
  {
    path: 'dividir-conta',
    loadComponent: () =>
      import('./features/calculators/equal-split/equal-split.component').then(
        (m) => m.EqualSplitComponent,
      ),
  },
  {
    path: 'dividir-conta-restaurante',
    loadComponent: () =>
      import('./features/calculators/item-split/item-split.component').then(
        (m) => m.ItemSplitComponent,
      ),
    data: { variant: 'restaurante' },
  },
  {
    path: 'dividir-conta-por-item',
    loadComponent: () =>
      import('./features/calculators/item-split/item-split.component').then(
        (m) => m.ItemSplitComponent,
      ),
    data: { variant: 'item' },
  },
  {
    path: 'calculadora-de-churrasco',
    loadComponent: () =>
      import('./features/calculators/churrasco/churrasco.component').then(
        (m) => m.ChurrascoComponent,
      ),
  },
  {
    path: 'dividir-aluguel',
    loadComponent: () =>
      import('./features/calculators/house-split/house-split.component').then(
        (m) => m.HouseSplitComponent,
      ),
    data: { variant: 'aluguel' },
  },
  {
    path: 'dividir-gastos-casal',
    loadComponent: () =>
      import('./features/calculators/house-split/house-split.component').then(
        (m) => m.HouseSplitComponent,
      ),
    data: { variant: 'casal' },
  },
  {
    path: 'dividir-gastos-republica',
    loadComponent: () =>
      import('./features/calculators/house-split/house-split.component').then(
        (m) => m.HouseSplitComponent,
      ),
    data: { variant: 'republica' },
  },
  {
    path: 'dividir-viagem',
    loadComponent: () =>
      import('./features/calculators/travel/travel.component').then((m) => m.TravelComponent),
  },
  {
    path: 'alternativa-splitwise',
    loadComponent: () =>
      import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'alternativa-splitwise' },
  },
  {
    path: 'privacidade',
    loadComponent: () =>
      import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'privacidade' },
  },
  {
    path: 'termos',
    loadComponent: () =>
      import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'termos' },
  },
  {
    path: 'ajuda',
    loadComponent: () =>
      import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
    data: { slug: 'ajuda' },
  },
  { path: '**', redirectTo: '' },
];
