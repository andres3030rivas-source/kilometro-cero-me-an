import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { DashboardController } from '../../../controllers/dashboard.controller';

/** Vista del formulario de tanqueo y sus cálculos preliminares. */
@Component({
  selector: 'app-formulario-tanqueo',
  imports: [DecimalPipe, ReactiveFormsModule],
  templateUrl: './formulario-tanqueo.html',
  styleUrl: './formulario-tanqueo.scss',
})
export class FormularioTanqueoComponent {
  /** Controlador que aporta el formulario y la acción de guardar. */
  protected readonly controller = inject(DashboardController);
}