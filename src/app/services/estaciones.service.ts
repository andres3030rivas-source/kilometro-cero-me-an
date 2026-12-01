
import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PaisEstaciones {
  code: string;
  name: string;
  stations: number;
  prices: number;
  lastUpdate: string | null;
}

export interface ConfiguracionPumperly {
  defaultCountry: string;
  enabledCountries: string[];
  defaultFuel: string;
  center: [number, number];
  zoom: number;
}

export interface RespuestaConfiguracionEstaciones {
  paises: PaisEstaciones[];
  configuracion: ConfiguracionPumperly;
  totales: {
    stations: number;
    prices: number;
  };
}

export interface RespuestaCombustibles {
  combustibles: string[];
}

export interface PropiedadesEstacion {
  id: string;
  country: string;
  name: string;
  brand: string;
  address: string;
  city: string;
  fuelType: string;
  currency: string;
  price: number;
  reportedAt: string;
  distanceKm: number;
}

export interface EstacionFeature {
  type: string;
  geometry: {
    type: string;
    coordinates: [number, number];
  };
  properties: PropiedadesEstacion;
}

export interface RespuestaEstaciones {
  type: string;
  features: EstacionFeature[];
}

@Injectable({ providedIn: 'root' })
export class EstacionesService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  configuracion(): Observable<RespuestaConfiguracionEstaciones> {
    return this.http.get<RespuestaConfiguracionEstaciones>(
      `${this.api}/estaciones/configuracion`
    );
  }

  buscarCombustibles(
    lat: number,
    lon: number,
    radiusKm: number
  ): Observable<RespuestaCombustibles> {
    const params = new HttpParams()
      .set('lat', lat)
      .set('lon', lon)
      .set('radius_km', radiusKm);

    return this.http.get<RespuestaCombustibles>(
      `${this.api}/estaciones/combustibles`,
      { params }
    );
  }

  buscarEstaciones(
    lat: number,
    lon: number,
    radiusKm: number,
    fuel: string,
    limit: number
  ): Observable<RespuestaEstaciones> {
    const params = new HttpParams()
      .set('lat', lat)
      .set('lon', lon)
      .set('radius_km', radiusKm)
      .set('fuel', fuel)
      .set('limit', limit);

    return this.http.get<RespuestaEstaciones>(
      `${this.api}/estaciones`,
      { params }
    );
  }
}
