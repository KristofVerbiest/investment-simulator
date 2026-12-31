import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Investment Simulator',
    loadComponent: () => import('./pages/simulator/simulator-page').then((m) => m.SimulatorPage),
  },
  {
    path: 'how-it-works',
    title: 'How it works – Investment Simulator',
    loadComponent: () => import('./pages/guide/guide-page').then((m) => m.GuidePage),
  },
  {
    path: 'glossary',
    title: 'Glossary – Investment Simulator',
    loadComponent: () => import('./pages/glossary/glossary-page').then((m) => m.GlossaryPage),
  },
  {
    path: 'privacy',
    title: 'Privacy – Investment Simulator',
    loadComponent: () => import('./pages/privacy/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'insights',
    loadChildren: () => import('./pages/insights/insights.routes').then((m) => m.insightRoutes),
  },
  { path: '**', redirectTo: '' },
];
