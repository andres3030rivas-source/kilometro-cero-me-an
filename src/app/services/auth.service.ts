import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import {
  Auth,
  authState,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
  UserCredential,
} from '@angular/fire/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(Auth);
  private readonly environmentInjector = inject(EnvironmentInjector);

  readonly usuario$ = authState(this.auth);

  iniciarSesion(email: string, password: string): Promise<UserCredential> {
    return runInInjectionContext(this.environmentInjector, () =>
      signInWithEmailAndPassword(this.auth, email, password),
    );
  }

  async registrar(nombre: string, email: string, password: string): Promise<UserCredential> {
    return runInInjectionContext(this.environmentInjector, async () => {
      const credencial = await createUserWithEmailAndPassword(this.auth, email, password);
      await updateProfile(credencial.user, { displayName: nombre.trim() });
      return credencial;
    });
  }

  continuarConGoogle(): Promise<UserCredential> {
    return runInInjectionContext(this.environmentInjector, () =>
      signInWithPopup(this.auth, new GoogleAuthProvider()),
    );
  }

  cerrarSesion(): Promise<void> {
    return runInInjectionContext(this.environmentInjector, () =>
      signOut(this.auth),
    );
  }

  get usuarioActual(): User | null {
    return this.auth.currentUser;
  }
}
