import { Component, Input, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DashboardController } from '../../../controllers/dashboard.controller';
import { TanqueoConId } from '../../../models/tanqueo.model';

/** Presenta el historial del vehículo y delega las eliminaciones. */
@Component({
  selector: 'app-tabla-tanqueos',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './tabla-tanqueos.html',
  styleUrl: './tabla-tanqueos.scss',
})
export class TablaTanqueosComponent {
  /** Registros ordenados y recalculados que se muestran en la tabla. */
  @Input({ required: true }) registros: TanqueoConId[] = [];
  /** Indica si el historial está en su carga inicial. */
  @Input() cargando = false;
  /** Controlador que confirma y ejecuta la eliminación. */
  protected readonly controller = inject(DashboardController);
}