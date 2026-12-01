import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { User } from '@angular/fire/auth';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { Tanqueo, TanqueoConId } from '../models/tanqueo.model';
import { AuthService } from '../services/auth.service';
import { CombustibleService } from '../services/combustible.service';
import { DashboardController } from './dashboard.controller';

describe('DashboardController', () => {
  const usuarioDemo = {
    uid: 'uid-demo-prueba',
    displayName: 'Usuario Demo',
    email: 'demo@combustible.test',
  } as unknown as User;
  const guardarTanqueo = vi.fn(async (_tanqueo: Tanqueo) => 'tanqueo-creado');
  const listarTanqueos = vi.fn((_uid: string) => of([] as TanqueoConId[]));
  const eliminarTanqueo = vi.fn(async (_id: string) => undefined);
  let controlador: DashboardController;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideZonelessChangeDetection(),
        {
          provide: AuthService,
          useValue: { usuario$: of(usuarioDemo), usuarioActual: usuarioDemo },
        },
        {
          provide: CombustibleService,
          useValue: {
            guardar: guardarTanqueo,
            listar: listarTanqueos,
            eliminar: eliminarTanqueo,
          },
        },
      ],
    });
    controlador = TestBed.inject(DashboardController);
  });

  it('guarda un tanqueo válido con el UID autenticado', async () => {
    controlador.formulario.setValue({
      fecha: '2026-10-02',
      litros: 32,
      precioPorLitro: 4500,
      odometro: 15000,
    });

    await controlador.guardar();

    expect(guardarTanqueo).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: 'uid-demo-prueba',
        fecha: '2026-10-02',
        litros: 32,
        precioPorLitro: 4500,
        odometro: 15000,
      }),
    );
    expect(controlador.formulario.controls.fecha.value).toBe('2026-10-02');
    expect(controlador.mensajeExito()).toBe('Tanqueo guardado correctamente');
  });

  it('no guarda datos inválidos y marca todos los controles como touched', async () => {
    controlador.formulario.patchValue({ litros: 0, precioPorLitro: null, odometro: null });

    await controlador.guardar();

    expect(guardarTanqueo).not.toHaveBeenCalled();
    expect(controlador.formulario.controls.fecha.touched).toBe(true);
    expect(controlador.formulario.controls.litros.touched).toBe(true);
    expect(controlador.formulario.controls.precioPorLitro.touched).toBe(true);
    expect(controlador.formulario.controls.odometro.touched).toBe(true);
  });
});