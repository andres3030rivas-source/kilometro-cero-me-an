import { inject, Injectable, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UserCredential } from '@angular/fire/auth';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class LoginController {
  private readonly formularioBuilder = inject(FormBuilder);
  private readonly autenticacion = inject(AuthService);
  private readonly router = inject(Router);

  readonly formulario = this.formularioBuilder.nonNullable.group({
    nombre: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly modoRegistro = signal(false);
  readonly mensajeError = signal<string | null>(null);
  readonly procesando = signal(false);

  alternarModo(): void {
    this.modoRegistro.update((actual) => !actual);

    const nombre = this.formulario.controls.nombre;

    if (this.modoRegistro()) {
      nombre.setValidators([
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/.*\S.*/),
      ]);
    } else {
      nombre.clearValidators();
    }

    nombre.updateValueAndValidity();
    this.mensajeError.set(null);
  }

  async enviarFormulario(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const { nombre, email, password } = this.formulario.getRawValue();

    await this.ejecutarAutenticacion(() =>
      this.modoRegistro()
        ? this.autenticacion.registrar(nombre, email, password)
        : this.autenticacion.iniciarSesion(email, password),
    );
  }

  async continuarConGoogle(): Promise<void> {
    await this.ejecutarAutenticacion(() =>
      this.autenticacion.continuarConGoogle(),
    );
  }

  async accesoRapidoDemo(): Promise<void> {
    const demo = environment.demoUser;

    if (!demo?.email || !demo.password) {
      this.mensajeError.set('La cuenta demo no está configurada en environment.ts.');
      return;
    }

    this.formulario.patchValue({
      email: demo.email,
      password: demo.password,
    });

    await this.ejecutarAutenticacion(() =>
      this.autenticacion.iniciarSesion(demo.email, demo.password),
    );
  }

  private async ejecutarAutenticacion(
    accion: () => Promise<UserCredential>,
  ): Promise<void> {
    this.procesando.set(true);
    this.mensajeError.set(null);

    try {
      await accion();
      await this.router.navigateByUrl('/dashboard');
    } catch (error: unknown) {
      console.error('Error de autenticación:', error);
      this.mensajeError.set(this.traducirError(error));
    } finally {
      this.procesando.set(false);
    }
  }

  private traducirError(error: unknown): string {
    const codigo =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : '';

    const mensajes: Record<string, string> = {
      'auth/email-already-in-use': 'Este correo ya tiene una cuenta. Inicia sesión.',
      'auth/invalid-credential': 'El correo o la contraseña no son correctos.',
      'auth/invalid-email': 'Escribe un correo electrónico válido.',
      'auth/popup-closed-by-user': 'Se cerró la ventana de Google antes de terminar.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/too-many-requests': 'Demasiados intentos. Espera un momento y vuelve a probar.',
      'auth/network-request-failed': 'No se pudo conectar. Revisa tu conexión a internet.',
    };

    return mensajes[codigo] ?? 'No se pudo completar el acceso. Inténtalo de nuevo.';
  }
}
