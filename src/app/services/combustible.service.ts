
import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Auth } from '@angular/fire/auth';
import { firstValueFrom, from, Observable, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Tanqueo, TanqueoConId } from '../models/tanqueo.model';

export interface ReporteUsuario {
  nombre: string;
  correo: string;
  totalRegistros: number;
  ultimoRegistro: string | null;
}

export interface CombustibleReferencia {
  id: number;
  tipo: string;
  unidad: string;
  precioReferencia: number;
  fuente: string;
}
export interface PrecioCombustibleExterno {
  tipo: string;
  precio: number;
  unidad: string;
}

export interface RespuestaPreciosExternos {
  pais: string;
  moneda: string;
  fechaActualizacion: string;
  fuentes: string[];
  precios: PrecioCombustibleExterno[];
}
@Injectable({ providedIn: 'root' })
export class CombustibleService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly api = environment.apiUrl;

  private async headers(): Promise<HttpHeaders> {
    const user = this.auth.currentUser;

    if (!user) {
      throw new Error('Se requiere una sesión autenticada.');
    }

    const token = await user.getIdToken();

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  reporte(): Observable<ReporteUsuario> {
    return from(this.headers()).pipe(
      switchMap(headers =>
        this.http.get<ReporteUsuario>(
          `${this.api}/reporte`,
          { headers }
        )
      )
    );
  }

  catalogoMock(): Observable<CombustibleReferencia[]> {
    return this.http.get<CombustibleReferencia[]>(
      `${this.api}/mock/combustibles`
    );
  }
  preciosExternos(): Observable<RespuestaPreciosExternos> {
  return this.http.get<RespuestaPreciosExternos>(
    `${this.api}/precios-externos`
  );
}

  listar(_uid: string): Observable<TanqueoConId[]> {
    return from(this.headers()).pipe(
      switchMap(headers =>
        this.http.get<TanqueoConId[]>(
          `${this.api}/tanqueos`,
          { headers }
        )
      )
    );
  }

  async guardar(tanqueo: Tanqueo): Promise<string> {
    const headers = await this.headers();

    const { id: _id, uid: _uid, ...datos } = tanqueo;

    const respuesta = await firstValueFrom(
      this.http.post<{ id: number }>(
        `${this.api}/tanqueos`,
        datos,
        { headers }
      )
    );

    return String(respuesta.id);
  }

  async eliminar(id: string): Promise<void> {
    const headers = await this.headers();

    await firstValueFrom(
      this.http.delete(
        `${this.api}/tanqueos/${encodeURIComponent(id)}`,
        { headers }
      )
    );
  }
}
