
import mongoose from 'mongoose';
import 'dotenv/config';

export async function conectarDB() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('Falta configurar la variable MONGODB_URI');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('MongoDB conectado correctamente');
  } catch (error) {
    console.error('Error al conectar con MongoDB:', error.message);
    throw error;
  }
}
