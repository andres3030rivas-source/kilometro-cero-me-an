
import admin from 'firebase-admin';
import 'dotenv/config';

if (!admin.apps.length) {
  let credential;

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT
    );

    credential = admin.credential.cert(serviceAccount);
  } else {
    credential = admin.credential.applicationDefault();
  }

  admin.initializeApp({ credential });
}

export async function autenticar(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';

    if (!authorization.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token requerido.' });
    }

    const decoded = await admin.auth().verifyIdToken(
      authorization.slice(7)
    );

    req.usuario = {
      uid: decoded.uid,
      email: decoded.email || '',
      nombre: decoded.name || decoded.email || 'Usuario'
    };

    next();
  } catch (error) {
    console.error('Error de autenticación:', error.message);
    res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }
}
