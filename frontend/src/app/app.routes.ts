import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
  },
  {
    path: 'quick-assessment',
    loadComponent: () => import('./features/quick-assessment/quick-assessment.component').then(m => m.QuickAssessmentComponent),
  },
  {
    path: 'pipeline',
    loadComponent: () => import('./features/pipeline/pipeline.component').then(m => m.PipelineComponent),
  },
  {
    path: 'pipelines',
    loadComponent: () => import('./features/pipelines/pipelines.component').then(m => m.PipelinesComponent),
  },
  {
    path: 'prompt-editor',
    loadComponent: () => import('./features/prompt-editor/prompt-editor.component').then(m => m.PromptEditorComponent),
  },
  {
    path: 'examples',
    loadComponent: () => import('./features/examples/examples.component').then(m => m.ExamplesComponent),
  },
  {
    path: 'version-history',
    loadComponent: () => import('./features/version-history/version-history.component').then(m => m.VersionHistoryComponent),
  },
  {
    path: 'reports',
    loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent),
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
