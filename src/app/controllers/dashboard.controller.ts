import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { User } from '@angular/fire/auth';
import { ChartData, ChartOptions } from 'chart.js';
import { catchError, filter, firstValueFrom, of, switchMap, take } from 'rxjs';
import { PALETA_GRAFICOS } from '../core/constantes';
import {
  CalculoVistaPrevia,
  calcularCostoCarga,
  calcularCostoPorKm,
  calcularConsumoParcial,
  calcularResumen,
  recalcularHistorial,
  ResumenCombustible,
  Tanqueo,
  TanqueoConId,
} from '../models/tanqueo.model';
import { AuthService } from '../services/auth.service';
import {
  CombustibleReferencia,
  CombustibleService,
  PrecioCombustibleExterno,
  ReporteUsuario
} from '../services/combustible.service';

/** Coordina carga, validación, persistencia y datos visuales del dashboard. */
@Injectable({ providedIn: 'root' })
export class DashboardController {
  private readonly formularioBuilder = inject(FormBuilder);
  private readonly autenticacion = inject(AuthService);
  private readonly combustible = inject(CombustibleService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly usuario = signal(this.autenticacion.usuarioActual);
  private temporizadorExito: ReturnType<typeof setTimeout> | null = null;
  /** Historial del usuario ordenado y recalculado desde el modelo. */
  readonly registros = signal<TanqueoConId[]>([]);
  readonly reporteUsuario = signal<ReporteUsuario | null>(null);
  readonly referenciasCombustible = signal<CombustibleReferencia[]>([]);
  readonly preciosExternos = signal<PrecioCombustibleExterno[]>([]);
readonly monedaPrecios = signal('COP');
readonly fechaPrecios = signal<string | null>(null);
readonly fuentesPrecios = signal<string[]>([]);
  /** Formulario reactivo para ingresar una carga nueva. */
  readonly formulario = this.formularioBuilder.group({
    fecha: this.formularioBuilder.nonNullable.control(
      new Date().toISOString().slice(0, 10),
      Validators.required,
    ),
    litros: this.formularioBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(Number.EPSILON),
    ]),
    precioPorLitro: this.formularioBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(Number.EPSILON),
    ]),
    odometro: this.formularioBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      (control: AbstractControl) => this.validarOdometroCreciente(control),
    ]),
  });
  /** Valores calculados en vivo a partir de los campos actuales. */
  readonly vistaPrevia = signal<CalculoVistaPrevia>({
    costoCarga: 0,
    consumo: null,
    costoPorKm: null,
  });
  /** Resumen agregado para las tarjetas informativas. */
  readonly resumen = computed<ResumenCombustible>(() => calcularResumen(this.registros()));
  /** Estado de carga inicial del historial. */
  readonly cargando = signal(true);
  /** Indica que la lectura falló y no se puede comprobar si ya existen registros. */
  readonly lecturaFallida = signal(false);
  /** Mensaje de error de lectura o escritura de datos. */
  readonly mensajeError = signal<string | null>(null);
  /** Confirmación temporal de guardado o carga de datos de ejemplo. */
  readonly mensajeExito = signal<string | null>(null);
  /** Estado ocupado durante una escritura en MySQL. */
  readonly guardando = signal(false);
  /** Estado ocupado al insertar la serie de datos de ejemplo. */
  readonly cargandoEjemplos = signal(false);
  /** Nombre o correo de la sesión activa. */
  readonly nombreUsuario = computed(
    () => this.usuario()?.displayName || this.usuario()?.email || 'Conductor',
  );

  /** Datos del gráfico de consumo por fecha. */
  readonly datosConsumo = computed<ChartData<'line'>>(() => {
    const registros = this.registros();

    return {
      labels: registros.map((registro) => registro.fecha),
      datasets: [
        {
          label: 'Consumo (km/L)',
          data: registros.map((registro) => registro.consumo),
          borderColor: PALETA_GRAFICOS.verde,
          backgroundColor: PALETA_GRAFICOS.verdeSuave,
          pointBackgroundColor: PALETA_GRAFICOS.coral,
          pointRadius: 4,
          tension: 0.32,
          spanGaps: false,
        },
      ],
    };
  });
  /** Datos del gráfico del costo total de cada carga. */
  readonly datosCostos = computed<ChartData<'bar'>>(() => {
    const registros = this.registros();

    return {
      labels: registros.map((registro) => registro.fecha),
      datasets: [
        {
          label: 'Costo de carga',
          data: registros.map((registro) => registro.costoCarga),
          backgroundColor: PALETA_GRAFICOS.lima,
          borderColor: PALETA_GRAFICOS.verde,
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    };
  });
  /** Opciones accesibles del gráfico de consumo. */
  readonly opcionesConsumo: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, position: 'bottom' } },
    scales: {
      x: { title: { display: true, text: 'Fecha del tanqueo' } },
      y: { beginAtZero: true, title: { display: true, text: 'Kilómetros por litro' } },
    },
  };
  /** Opciones accesibles del gráfico de costos. */
  readonly opcionesCostos: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, position: 'bottom' } },
    scales: {
      x: { title: { display: true, text: 'Fecha del tanqueo' } },
      y: { beginAtZero: true, title: { display: true, text: 'Costo de la carga' } },
    },
  };

  /**
   * Conecta los cambios del formulario y observa el historial del usuario.
   * @returns No retorna un valor; configura suscripciones destruidas con la vista.
   */
  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorExito !== null) {
        clearTimeout(this.temporizadorExito);
      }
    });

this.combustible.preciosExternos()
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe({
    next: respuesta => {
      this.preciosExternos.set(respuesta.precios);
      this.monedaPrecios.set(respuesta.moneda);
      this.fechaPrecios.set(respuesta.fechaActualizacion);
      this.fuentesPrecios.set(respuesta.fuentes);
    },
    error: error => {
      console.warn('No fue posible consultar los precios externos:', error);
    }
  });

    this.formulario.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.actualizarVistaPrevia();
    });

    this.autenticacion.usuario$
      .pipe(
        switchMap((usuario) => {
          this.usuario.set(usuario);
          this.reporteUsuario.set(null);
          if (!usuario) {
            this.registros.set([]);
            this.cargando.set(false);
            return of([] as TanqueoConId[]);
          }

          this.cargando.set(true);
          void this.cargarReporte();
          this.lecturaFallida.set(false);
          return of(usuario).pipe(
            filter(
              (autenticado): autenticado is User =>
                typeof autenticado.uid === 'string' && autenticado.uid.trim().length > 0,
            ),
            switchMap((autenticado) =>
              this.combustible.listar(autenticado.uid).pipe(
                catchError((error: unknown) => {
                  console.error('Error leyendo tanqueos desde MySQL:', error);
                  this.lecturaFallida.set(true);
                  const codigo = this.codigoError(error);
                  this.mensajeError.set(
                    `No se pudo cargar el historial de tanqueos (${codigo}).`,
                  );
                  return of(this.registros());
                }),
              ),
            ),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((registros) => {
        this.registros.set(recalcularHistorial(registros));
        this.cargando.set(false);
        if (!this.lecturaFallida()) {
          this.mensajeError.set(null);
        }
        this.formulario.controls.odometro.updateValueAndValidity({ emitEvent: false });
        this.actualizarVistaPrevia();
      });
  }

  /**
   * Valida y persiste el tanqueo del formulario actual.
   * @returns Promesa que termina cuando la API confirma o rechaza la escritura en MySQL.
   */
  async guardar(): Promise<void> {
    if (this.cargandoEjemplos()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.mensajeError.set('Revisa los campos marcados antes de guardar el tanqueo.');
      return;
    }

    const { fecha, litros, precioPorLitro, odometro } = this.formulario.getRawValue();
    const usuario = await this.obtenerUsuarioAutenticado();
    if (litros === null || precioPorLitro === null || odometro === null) {
      this.formulario.markAllAsTouched();
      return;
    }
    if (!usuario) {
      this.mensajeError.set('No hay una sesión autenticada disponible. Inicia sesión de nuevo.');
      return;
    }
    this.usuario.set(usuario);

    const ultimoRegistro = this.registros().at(-1);
    if (ultimoRegistro && odometro <= ultimoRegistro.odometro) {
      this.formulario.controls.odometro.setErrors({ odometroNoCreciente: true });
      this.formulario.controls.odometro.markAsTouched();
      return;
    }

    const anterior = ultimoRegistro?.odometro ?? null;
    const costoCarga = calcularCostoCarga(litros, precioPorLitro);
    const tanqueo: Tanqueo = {
      fecha,
      litros,
      precioPorLitro,
      odometro,
      costoCarga,
      consumo: calcularConsumoParcial(odometro, anterior, litros),
      costoPorKm: calcularCostoPorKm(costoCarga, odometro, anterior),
      uid: usuario.uid,
    };

    this.guardando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);
    try {
      await this.combustible.guardar(tanqueo);
      await this.cargarReporte();
      this.mostrarExito('Tanqueo guardado correctamente');
      this.formulario.reset({
        fecha,
        litros: null,
        precioPorLitro: null,
        odometro: null,
      });
    } catch (error: unknown) {
      console.error('Error guardando tanqueo:', error);
      this.mensajeError.set(`No se pudo guardar el tanqueo (${this.codigoError(error)}).`);
    } finally {
      this.guardando.set(false);
    }
  }

  /**
   * Solicita confirmación y elimina un tanqueo de la colección visible.
   * @param registro Documento que se eliminará si se confirma la acción.
   * @returns Promesa que termina al eliminar o cancelar la operación.
   */
  async eliminar(registro: TanqueoConId): Promise<void> {
    const confirmar = window.confirm(
      `¿Eliminar el tanqueo del ${registro.fecha} por ${registro.litros.toFixed(1)} L?`,
    );
    if (!confirmar) {
      return;
    }

    try {
      await this.combustible.eliminar(registro.id);
    } catch (error: unknown) {
      console.error('Error eliminando tanqueo:', error);
      this.mensajeError.set(`No se pudo eliminar el tanqueo (${this.codigoError(error)}).`);
    }
  }

  /**
   * Inserta seis tanqueos coherentes para la cuenta autenticada.
   * @returns Promesa que termina al insertar los datos o informar el error.
   */
  async cargarDatosEjemplo(): Promise<void> {
    if (this.cargandoEjemplos() || this.guardando() || this.cargando()) {
      return;
    }
    if (this.lecturaFallida()) {
      this.mensajeError.set('No se pueden cargar ejemplos hasta que MySQL lea el historial.');
      return;
    }

    const usuario = await this.obtenerUsuarioAutenticado();
    if (!usuario) {
      this.mensajeError.set('No hay una sesión autenticada disponible. Inicia sesión de nuevo.');
      return;
    }

    const registrosActuales = this.registros();
    if (
      registrosActuales.length > 0 &&
      !window.confirm(
        `Ya tienes ${registrosActuales.length} tanqueos. ¿Agregar seis registros de ejemplo al historial?`,
      )
    ) {
      return;
    }

    const muestras = [
      { litros: 10.2, precio: 4500, distancia: 320 },
      { litros: 12.4, precio: 4520, distancia: 360 },
      { litros: 9.8, precio: 4490, distancia: 330 },
      { litros: 13.1, precio: 4580, distancia: 385 },
      { litros: 8.6, precio: 4475, distancia: 345 },
      { litros: 11.3, precio: 4510, distancia: 370 },
    ];
    let odometroAnterior = registrosActuales.reduce(
      (mayor, registro) => Math.max(mayor, registro.odometro),
      0,
    );
    let insertados = 0;

    this.cargandoEjemplos.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);
    try {
      for (const [indice, muestra] of muestras.entries()) {
        const odometro =
          indice === 0 && odometroAnterior === 0
            ? 15000
            : Math.max(15000, odometroAnterior) + muestra.distancia;
        const costoCarga = calcularCostoCarga(muestra.litros, muestra.precio);
        const tanqueo: Tanqueo = {
          fecha: this.fechaDeEjemplo(indice),
          litros: muestra.litros,
          precioPorLitro: muestra.precio,
          odometro,
          costoCarga,
          consumo: calcularConsumoParcial(odometro, odometroAnterior || null, muestra.litros),
          costoPorKm: calcularCostoPorKm(costoCarga, odometro, odometroAnterior || null),
          uid: usuario.uid,
        };

        await this.combustible.guardar(tanqueo);
        odometroAnterior = odometro;
        insertados += 1;
      }

      const registrosActualizados = await firstValueFrom(
        this.combustible.listar(usuario.uid).pipe(take(1))
      );

      this.registros.set(recalcularHistorial(registrosActualizados));

      this.mostrarExito('Se cargaron seis tanqueos de ejemplo correctamente');    } catch (error: unknown) {
      console.error('Error cargando datos de ejemplo:', error);
      this.mensajeError.set(
        `No se pudieron cargar todos los datos de ejemplo (${insertados} de 6): ${this.codigoError(error)}.`,
      );
    } finally {
      this.cargandoEjemplos.set(false);
    }
  }

  /**
   * Cierra la sesión y vuelve a la pantalla de acceso.
   * @returns Promesa que termina después de cerrar la sesión y navegar.
   */
  async cerrarSesion(): Promise<void> {
    await this.autenticacion.cerrarSesion();
    await this.router.navigateByUrl('/login');
  }

  /**
   * Actualiza las métricas en vivo usando el tanqueo de odómetro inmediatamente menor.
   * @returns No retorna un valor; publica el nuevo resultado calculado.
   */
  private async cargarReporte(): Promise<void> {
  try {
    const reporte = await firstValueFrom(
      this.combustible.reporte().pipe(take(1))
    );

    this.reporteUsuario.set(reporte);
  } catch (error) {
    console.error('No se pudo cargar el reporte:', error);
    this.reporteUsuario.set(null);
  }
}
  private actualizarVistaPrevia(): void {
    const { litros, precioPorLitro, odometro } = this.formulario.getRawValue();
    const litrosValidos = litros !== null && litros > 0;
    const precioValido = precioPorLitro !== null && precioPorLitro > 0;
    const costoCarga = litrosValidos && precioValido
      ? calcularCostoCarga(litros, precioPorLitro)
      : 0;
    const anterior = odometro === null
      ? null
      : this.registros().filter((registro) => registro.odometro < odometro).at(-1)?.odometro ?? null;

    this.vistaPrevia.set({
      costoCarga,
      consumo:
        litrosValidos && odometro !== null
          ? calcularConsumoParcial(odometro, anterior, litros)
          : null,
      costoPorKm:
        odometro !== null && costoCarga > 0
          ? calcularCostoPorKm(costoCarga, odometro, anterior)
          : null,
    });
  }

  /**
   * Comprueba que la nueva lectura supere el odómetro más reciente.
   * @param control Control cuyo valor se valida.
   * @returns Error de formulario cuando la lectura no es creciente.
   */
  private validarOdometroCreciente(control: AbstractControl): ValidationErrors | null {
    const valor = control.value;
    const ultimoRegistro = this.registros().at(-1);

    return typeof valor === 'number' && ultimoRegistro && valor <= ultimoRegistro.odometro
      ? { odometroNoCreciente: true }
      : null;
  }

  /**
   * Espera el primer estado de autenticación resuelto si el usuario aún no está en memoria.
   * @returns Usuario autenticado o `null` si no hay una sesión activa.
   */
  private async obtenerUsuarioAutenticado(): Promise<User | null> {
    const usuarioActual = this.usuario() ?? this.autenticacion.usuarioActual;
    if (usuarioActual) {
      return usuarioActual;
    }

    return firstValueFrom(this.autenticacion.usuario$.pipe(take(1)));
  }

  /**
   * Genera seis fechas distintas distribuidas entre los últimos meses.
   * @param indice Posición del tanqueo de ejemplo, entre 0 y 5.
   * @returns Fecha ISO `YYYY-MM-DD`.
   */
  private fechaDeEjemplo(indice: number): string {
    const fecha = new Date();
    fecha.setUTCDate(1);
    fecha.setUTCMonth(fecha.getUTCMonth() - (5 - indice));
    fecha.setUTCDate(15);
    return fecha.toISOString().slice(0, 10);
  }

  /**
   * Muestra una confirmación de operación durante tres segundos.
   * @param mensaje Texto de éxito que se presentará en el dashboard.
   * @returns No retorna un valor; programa el cierre del mensaje.
   */
  private mostrarExito(mensaje: string): void {
    if (this.temporizadorExito !== null) {
      clearTimeout(this.temporizadorExito);
    }

    this.mensajeExito.set(mensaje);
    this.temporizadorExito = setTimeout(() => {
      this.mensajeExito.set(null);
      this.temporizadorExito = null;
    }, 3000);
  }

  /**
   * Extrae el código de un error Firebase sin asumir su forma.
   * @param error Error recibido del SDK u otra capa.
   * @returns Código del SDK o `error-desconocido`.
   */
  private codigoError(error: unknown): string {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
      return 'error-desconocido';
    }
    if (typeof error.code !== 'string' || error.code.trim().length === 0) {
      return 'error-desconocido';
    }

    return error.code.split('/').at(-1) ?? error.code;
  }
}