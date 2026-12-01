import { Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LoginController } from '../../controllers/login.controller';

/** Vista declarativa para registro e inicio de sesión. */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent {
  /** Controlador que administra el formulario y las acciones de acceso. */
  protected readonly controller = inject(LoginController);
}