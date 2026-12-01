
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  EstacionesService,
  PaisEstaciones,
  PropiedadesEstacion,
} from '../../services/estaciones.service';

@Component({
  selector: 'app-estaciones',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './estaciones.html',
  styleUrl: './estaciones.scss',
})
export class EstacionesComponent implements OnInit {
  private readonly estacionesService = inject(EstacionesService);
  private readonly cdr = inject(ChangeDetectorRef);

  private readonly coordenadasPorPais: Record<
    string,
    { latitud: number; longitud: number }
  > = {
    ES: { latitud: 40.4168, longitud: -3.7038 },
    FR: { latitud: 48.8566, longitud: 2.3522 },
    PT: { latitud: 38.7223, longitud: -9.1393 },
    IT: { latitud: 41.9028, longitud: 12.4964 },
    AT: { latitud: 48.2082, longitud: 16.3738 },
    DE: { latitud: 52.52, longitud: 13.405 },
    GB: { latitud: 51.5072, longitud: -0.1276 },
    SI: { latitud: 46.0569, longitud: 14.5058 },
    NL: { latitud: 52.3676, longitud: 4.9041 },
    BE: { latitud: 50.8503, longitud: 4.3517 },
    LU: { latitud: 49.6116, longitud: 6.1319 },
    RO: { latitud: 44.4268, longitud: 26.1025 },
    GR: { latitud: 37.9838, longitud: 23.7275 },
    HR: { latitud: 45.815, longitud: 15.9819 },
    CH: { latitud: 46.948, longitud: 7.4474 },
    PL: { latitud: 52.2297, longitud: 21.0122 },
    CZ: { latitud: 50.0755, longitud: 14.4378 },
    HU: { latitud: 47.4979, longitud: 19.0402 },
    BG: { latitud: 42.6977, longitud: 23.3219 },
    SK: { latitud: 48.1486, longitud: 17.1077 },
    DK: { latitud: 55.6761, longitud: 12.5683 },
    SE: { latitud: 59.3293, longitud: 18.0686 },
    NO: { latitud: 59.9139, longitud: 10.7522 },
    RS: { latitud: 44.7866, longitud: 20.4489 },
    FI: { latitud: 60.1699, longitud: 24.9384 },
    EE: { latitud: 59.437, longitud: 24.7536 },
    LV: { latitud: 56.9496, longitud: 24.1052 },
    LT: { latitud: 54.6872, longitud: 25.2797 },
    BA: { latitud: 43.8563, longitud: 18.4131 },
    MK: { latitud: 41.9981, longitud: 21.4254 },
    TR: { latitud: 39.9334, longitud: 32.8597 },
    MD: { latitud: 47.0105, longitud: 28.8638 },
    IS: { latitud: 64.1466, longitud: -21.9426 },
    CY: { latitud: 35.1856, longitud: 33.3823 },
    TW: { latitud: 25.033, longitud: 121.5654 },
    AU: { latitud: -35.2809, longitud: 149.13 },
    AR: { latitud: -34.6037, longitud: -58.3816 },
    MX: { latitud: 19.4326, longitud: -99.1332 },
  };

  paises: PaisEstaciones[] = [];
  estaciones: PropiedadesEstacion[] = [];
  combustiblesDisponibles: string[] = [];

  pais = 'ES';
  combustible = 'B7';
  latitud = 40.4;
  longitud = -3.7;
  radio = 5;
  limite = 20;

  cargando = false;
  cargandoConfiguracion = true;
  cargandoCombustibles = false;

  mensajeError = '';
  mensaje = '';
  mensajeCombustibles = '';

  ngOnInit(): void {
    this.estacionesService.configuracion().subscribe({
      next: (respuesta) => {
        this.paises = respuesta.paises.filter(
          (pais) =>
            respuesta.configuracion.enabledCountries.includes(pais.code) &&
            pais.prices > 0
        );

        this.pais = respuesta.configuracion.defaultCountry;
        this.cambiarPais();

        this.cargandoConfiguracion = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.mensajeError =
          'No fue posible cargar la configuración de estaciones.';
        this.cargandoConfiguracion = false;
        this.cdr.markForCheck();
      },
    });
  }

  cambiarPais(): void {

    const coordenadas = this.coordenadasPorPais[this.pais];

    if (coordenadas) {
      this.latitud = coordenadas.latitud;
      this.longitud = coordenadas.longitud;
      this.estaciones = [];
      this.mensaje = '';
      this.mensajeError = '';
      this.cargarCombustibles();
    }

    this.cdr.markForCheck();
  }
  cambiarCombustible(): void {
  this.estaciones = [];
  this.mensaje = '';
  this.mensajeError = '';
  this.cdr.markForCheck();
}

  cargarCombustibles(): void {
    this.cargandoCombustibles = true;
    this.mensajeCombustibles = '';
    this.combustiblesDisponibles = [];

    this.estacionesService
      .buscarCombustibles(
        Number(this.latitud),
        Number(this.longitud),
        Number(this.radio)
      )
      .subscribe({
        next: (respuesta) => {
          this.combustiblesDisponibles = respuesta.combustibles || [];

          if (this.combustiblesDisponibles.includes('B7')) {
            this.combustible = 'B7';
          } else if (
            !this.combustiblesDisponibles.includes(this.combustible)
          ) {
            this.combustible = this.combustiblesDisponibles[0] || '';
          }

          if (this.combustiblesDisponibles.length === 0) {
            this.mensajeCombustibles =
              'No se encontraron combustibles disponibles en esta ubicación.';
          }

          this.cargandoCombustibles = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.mensajeCombustibles =
            'No fue posible consultar los combustibles disponibles.';
          this.cargandoCombustibles = false;
          this.cdr.markForCheck();
        },
      });
  }

  buscar(): void {
    if (!this.combustible) {
      this.mensajeError =
        'Selecciona un combustible disponible antes de continuar.';
      return;
    }

    this.cargando = true;
    this.mensajeError = '';
    this.mensaje = '';
    this.estaciones = [];

    this.estacionesService
      .buscarEstaciones(
        Number(this.latitud),
        Number(this.longitud),
        Number(this.radio),
        this.combustible,
        Number(this.limite)
      )
      .subscribe({
        next: (respuesta) => {
          this.estaciones = respuesta.features.map(
            (estacion) => estacion.properties
          );

          if (this.estaciones.length === 0) {
            this.mensaje =
              'No se encontraron estaciones en esta ubicación.';
          }

          this.cargando = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.mensajeError =
            'No se pudieron consultar las estaciones. Verifica las coordenadas e inténtalo nuevamente.';
          this.cargando = false;
          this.cdr.markForCheck();
        },
      });
  }
}
