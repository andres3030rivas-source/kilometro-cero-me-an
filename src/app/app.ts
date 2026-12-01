import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Componente raíz que aloja las vistas seleccionadas por el router. */
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
}
