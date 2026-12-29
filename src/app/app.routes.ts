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
    path: 'insights',
    title: 'Insights – Investment Simulator',
    loadComponent: () => import('./pages/insights/insights-page').then((m) => m.InsightsPage),
  },
  { path: '**', redirectTo: '' },
];
