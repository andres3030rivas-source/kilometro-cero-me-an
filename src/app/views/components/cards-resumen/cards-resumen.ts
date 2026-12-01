import { DecimalPipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { ResumenCombustible } from '../../../models/tanqueo.model';

/** Presenta las métricas agregadas del historial del vehículo. */
@Component({
  selector: 'app-cards-resumen',
  imports: [DecimalPipe],
  templateUrl: './cards-resumen.html',
  styleUrl: './cards-resumen.scss',
})
export class CardsResumenComponent {
  /** Totales y promedios derivados por el modelo. */
  @Input({ required: true }) resumen!: ResumenCombustible;
}