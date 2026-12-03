
import { Component, inject, signal, DestroyRef } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { interval, of } from 'rxjs';
import { catchError, startWith, switchMap } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../environments/environment';

interface EstadoAplicacion {
  suspended: boolean;
  message: string;
}

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly suspendida = signal(false);
  readonly mensaje = signal('Aplicación temporalmente suspendida');

  constructor() {
    interval(30000)
      .pipe(
        startWith(0),
        switchMap(() =>
          this.http.get<EstadoAplicacion>(
            `${environment.apiUrl}/status`
          ).pipe(
            catchError(() => of(null))
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((estado) => {
        if (estado) {
          this.suspendida.set(estado.suspended);
          this.mensaje.set(estado.message);
        }
      });
  }
}
