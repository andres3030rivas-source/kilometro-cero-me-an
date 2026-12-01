import { Component, inject } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { DashboardController } from '../../../controllers/dashboard.controller';

/** Vista de los gráficos de consumo y costos por fecha. */
@Component({
  selector: 'app-grafico-consumo',
  imports: [BaseChartDirective],
  templateUrl: './grafico-consumo.html',
  styleUrl: './grafico-consumo.scss',
})
export class GraficoConsumoComponent {
  /** Controlador que actualiza las series cuando cambia el historial. */
  protected readonly controller = inject(DashboardController);
}