/** Configuración de Firebase de ejemplo; reemplaza cada valor en environment.ts. */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  firebase: {
    apiKey: 'PEGA_AQUI_TU_API_KEY',
    authDomain: 'TU_PROYECTO.firebaseapp.com',
    projectId: 'TU_PROYECTO',
    storageBucket: 'TU_PROYECTO.firebasestorage.app',
    messagingSenderId: 'TU_SENDER_ID',
    appId: 'TU_APP_ID',
  },
  demoUser: {
    email: 'demo@combustible.test',
    password: 'Demo12345',
  },
};