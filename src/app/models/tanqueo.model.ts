/** Datos persistidos de un tanqueo realizado por una persona usuaria. */
export interface Tanqueo {
  /** ID del registro presente solo al leer datos. */
  id?: string;
  /** Fecha local del tanqueo, en formato ISO `yyyy-MM-dd`. */
  fecha: string;
  /** Combustible cargado, en litros. */
  litros: number;
  /** Precio pagado por litro. */
  precioPorLitro: number;
  /** Lectura del odómetro al terminar la carga, en kilómetros. */
  odometro: number;
  /** Costo total de la carga. */
  costoCarga: number;
  /** Rendimiento desde el tanqueo anterior; es nulo para el primero. */
  consumo: number | null;
  /** Costo por kilómetro desde el tanqueo anterior; puede ser nulo. */
  costoPorKm: number | null;
  /** UID de Firebase Authentication propietario del registro. */
  uid: string;
}

/** Tanqueo leído de MySQL e identificado con el ID del registro. */
export interface TanqueoConId extends Tanqueo {
  /** ID único del registro MySQL. */
  id: string;
}

/** Datos derivados que se muestran durante la edición del formulario. */
export interface CalculoVistaPrevia {
  /** Costo de la carga actual. */
  costoCarga: number;
  /** Rendimiento actual en km/L o nulo si no hay base válida. */
  consumo: number | null;
  /** Costo por kilómetro o nulo si no hay base válida. */
  costoPorKm: number | null;
}

/** Resumen agregado que alimenta las tarjetas del dashboard. */
export interface ResumenCombustible {
  /** Suma de todos los costos registrados. */
  totalGastado: number;
  /** Suma de todos los litros registrados. */
  totalLitros: number;
  /** Promedio de los consumos válidos en km/L. */
  consumoPromedio: number | null;
  /** Promedio de los costos válidos por kilómetro. */
  costoPromedioPorKm: number | null;
}

/**
 * Calcula el costo de una carga.
 * @param litros Cantidad de combustible cargada.
 * @param precioPorLitro Precio de cada litro.
 * @returns Costo total de la carga.
 */
export function calcularCostoCarga(litros: number, precioPorLitro: number): number {
  return litros * precioPorLitro;
}

/**
 * Calcula el consumo entre dos lecturas válidas del odómetro.
 * @param kmActual Odómetro del tanqueo actual.
 * @param kmAnterior Odómetro del tanqueo previo.
 * @param litros Litros cargados en el tanqueo actual.
 * @returns Rendimiento en km/L o `null` si la división no es válida.
 */
export function calcularConsumoParcial(
  kmActual: number,
  kmAnterior: number | null,
  litros: number,
): number | null {
  if (kmAnterior === null || litros <= 0 || kmActual - kmAnterior <= 0) {
    return null;
  }

  return (kmActual - kmAnterior) / litros;
}

/**
 * Calcula el costo por kilómetro recorrido.
 * @param costoCarga Costo total de la carga actual.
 * @param kmActual Odómetro del tanqueo actual.
 * @param kmAnterior Odómetro del tanqueo previo.
 * @returns Costo por kilómetro o `null` si la distancia no es positiva.
 */
export function calcularCostoPorKm(
  costoCarga: number,
  kmActual: number,
  kmAnterior: number | null,
): number | null {
  if (kmAnterior === null || kmActual - kmAnterior <= 0) {
    return null;
  }

  return costoCarga / (kmActual - kmAnterior);
}

/**
 * Ordena los tanqueos y vuelve a calcular sus métricas relativas.
 * @param registros Tanqueos pertenecientes a la persona usuaria actual.
 * @returns Historial ordenado por odómetro y fecha con métricas consistentes.
 */
export function recalcularHistorial(registros: TanqueoConId[]): TanqueoConId[] {
  const ordenados = [...registros].sort(
    (a, b) => a.odometro - b.odometro || a.fecha.localeCompare(b.fecha),
  );

  return ordenados.map((registro, indice) => {
    const anterior = indice > 0 ? ordenados[indice - 1].odometro : null;
    const costoCarga = calcularCostoCarga(registro.litros, registro.precioPorLitro);

    return {
      ...registro,
      costoCarga,
      consumo: calcularConsumoParcial(registro.odometro, anterior, registro.litros),
      costoPorKm: calcularCostoPorKm(costoCarga, registro.odometro, anterior),
    };
  });
}

/**
 * Resume costos, litros y promedios de un historial ya recalculado.
 * @param registros Historial de tanqueos de una persona usuaria.
 * @returns Totales y promedios válidos, usando `null` si no hay muestras.
 */
export function calcularResumen(registros: TanqueoConId[]): ResumenCombustible {
  const consumos = registros.flatMap((registro) =>
    registro.consumo === null ? [] : [registro.consumo],
  );
  const costosPorKm = registros.flatMap((registro) =>
    registro.costoPorKm === null ? [] : [registro.costoPorKm],
  );

  return {
    totalGastado: registros.reduce((total, registro) => total + registro.costoCarga, 0),
    totalLitros: registros.reduce((total, registro) => total + registro.litros, 0),
    consumoPromedio:
      consumos.length === 0
        ? null
        : consumos.reduce((total, consumo) => total + consumo, 0) / consumos.length,
    costoPromedioPorKm:
      costosPorKm.length === 0
        ? null
        : costosPorKm.reduce((total, costo) => total + costo, 0) / costosPorKm.length,
  };
}