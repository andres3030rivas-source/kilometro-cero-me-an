import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardController } from '../../controllers/dashboard.controller';
import { CardsResumenComponent } from '../components/cards-resumen/cards-resumen';
import { FormularioTanqueoComponent } from '../components/formulario-tanqueo/formulario-tanqueo';
import { GraficoConsumoComponent } from '../components/grafico-consumo/grafico-consumo';
import { TablaTanqueosComponent } from '../components/tabla-tanqueos/tabla-tanqueos';

/** Vista principal privada que compone el panel de combustible. */
@Component({
  selector: 'app-dashboard',
  providers: [DashboardController],
  imports: [
    CardsResumenComponent,
    FormularioTanqueoComponent,
    GraficoConsumoComponent,
    TablaTanqueosComponent,
    RouterLink,
      DatePipe,
  DecimalPipe,

  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent {
  /** Controlador que aporta los datos y las acciones del dashboard. */
  protected readonly controller = inject(DashboardController);
}
