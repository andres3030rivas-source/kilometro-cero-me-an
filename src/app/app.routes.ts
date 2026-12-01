import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
	{
		path: 'login',
		loadComponent: () => import('./views/login/login').then((modulo) => modulo.LoginComponent),
	},
	{
		path: 'dashboard',
		canActivate: [authGuard],
		loadComponent: () =>
			import('./views/dashboard/dashboard').then((modulo) => modulo.DashboardComponent),
	},
	{
  path: 'estaciones',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./views/estaciones/estaciones').then((modulo) => modulo.EstacionesComponent),
},
	{ path: '', pathMatch: 'full', redirectTo: 'dashboard' },
	{ path: '**', redirectTo: 'dashboard' },
];
