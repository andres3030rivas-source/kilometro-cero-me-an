import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Protege las rutas privadas y redirige a login cuando no existe sesión.
 * @returns Resultado de acceso o UrlTree de redirección.
 */
export const authGuard: CanActivateFn = () => {
  const autenticacion = inject(AuthService);
  const router = inject(Router);

  return autenticacion.usuario$.pipe(
    take(1),
    map((usuario) => (usuario ? true : router.parseUrl('/login'))),
  );
};