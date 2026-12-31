import { Routes } from '@angular/router';
import { InsightPage } from './insight-page';
import { INSIGHTS } from './insights';
import { InsightsPage } from './insights-page';

export const insightRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Insights – Investment Simulator',
    component: InsightsPage,
  },
  ...INSIGHTS.map((insight) => ({
    path: insight.path,
    title: `${insight.title} – Investment Simulator`,
    component: InsightPage,
    data: { insight },
    children: [{ path: '', loadComponent: insight.load }],
  })),
  { path: '**', redirectTo: '/insights' },
];
