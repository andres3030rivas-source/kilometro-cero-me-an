
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import mongoose from 'mongoose';

import { conectarDB } from './db.js';
import Tanqueo from './models/tanqueo.model.js';
import { autenticar } from './auth.js';

const app = express();

app.set('trust proxy', 1);

app.use(helmet());

app.use(cors({
  origin: (process.env.FRONTEND_ORIGIN || 'http://localhost:4200').split(','),
  credentials: false
}));

app.use(express.json({ limit: '32kb' }));
// Estado público de la aplicación para el frontend
app.get('/api/status', (_req, res) => {
  const suspended = process.env.APP_SUSPENDED === 'true';

  res.json({
    suspended,
    message: suspended
      ? 'Aplicación temporalmente suspendida'
      : 'Aplicación disponible'
  });
});

// Modo de mantenimiento controlado desde Railway
app.use('/api', (req, res, next) => {
 if (
  process.env.APP_SUSPENDED === 'true' &&
  req.path !== '/health'
) {
    return res.status(503).json({
      suspended: true,
      message: 'Aplicación temporalmente suspendida'
    });
  }

  next();
});

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300
}));

// Estado de la conexión con MongoDB
app.get('/api/health', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        ok: false,
        error: 'Base de datos no disponible.'
      });
    }

    await mongoose.connection.db.admin().ping();

    res.json({
      ok: true,
      database: 'MongoDB'
    });
  } catch (error) {
    console.error('Error verificando MongoDB:', error.message);

    res.status(503).json({
      ok: false,
      error: 'Base de datos no disponible.'
    });
  }
});

// Obtener tanqueos del usuario autenticado
app.get('/api/tanqueos', autenticar, async (req, res, next) => {
  try {
    const registros = await Tanqueo.find({
      uid: req.usuario.uid
    })
      .sort({ odometro: 1, fecha: 1 })
      .lean();

    res.json(registros.map(registro => ({
      ...registro,
      id: String(registro._id),
      _id: undefined,
      uid: req.usuario.uid
    })));
  } catch (error) {
    next(error);
  }
});

// Guardar un tanqueo
app.post('/api/tanqueos', autenticar, async (req, res, next) => {
  try {
    const {
      fecha,
      litros,
      precioPorLitro,
      odometro,
      costoCarga,
      consumo,
      costoPorKm
    } = req.body;

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ||
      ![litros, precioPorLitro, odometro, costoCarga]
        .every(valor => Number.isFinite(Number(valor))) ||
      Number(litros) <= 0 ||
      Number(precioPorLitro) <= 0 ||
      Number(odometro) < 0 ||
      Number(costoCarga) < 0
    ) {
      return res.status(400).json({
        error: 'Datos del tanqueo inválidos.'
      });
    }

    const registro = await Tanqueo.create({
      uid: req.usuario.uid,
      fecha,
      litros: Number(litros),
      precioPorLitro: Number(precioPorLitro),
      odometro: Number(odometro),
      costoCarga: Number(costoCarga),
      consumo: consumo == null ? null : Number(consumo),
      costoPorKm: costoPorKm == null ? null : Number(costoPorKm)
    });

    res.status(201).json({
      id: String(registro._id)
    });
  } catch (error) {
    next(error);
  }
});

// Eliminar un tanqueo del usuario autenticado
app.delete('/api/tanqueos/:id', autenticar, async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: 'ID inválido.'
      });
    }

    const registro = await Tanqueo.findOneAndDelete({
      _id: id,
      uid: req.usuario.uid
    });

    if (!registro) {
      return res.status(404).json({
        error: 'Registro no encontrado.'
      });
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

// Reporte del usuario autenticado
app.get('/api/reporte', autenticar, async (req, res, next) => {
  try {
    const uid = req.usuario.uid;

    const totalRegistros = await Tanqueo.countDocuments({ uid });

    const ultimo = await Tanqueo.findOne({ uid })
      .sort({ fecha: -1 })
      .select('fecha')
      .lean();

    res.json({
      nombre: req.usuario.nombre,
      correo: req.usuario.email,
      totalRegistros,
      ultimoRegistro: ultimo?.fecha || null
    });
  } catch (error) {
    next(error);
  }
});

// API REST externa: precios de combustibles en Colombia
app.get('/api/precios-externos', async (_req, res) => {
  try {
    const respuesta = await fetch(
      'https://openvan.camp/api/fuel/prices?source=control-combustible',
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!respuesta.ok) {
      return res.status(502).json({
        error: 'No fue posible consultar la API externa.'
      });
    }

    const resultado = await respuesta.json();
    const colombia = resultado?.data?.CO;

    if (!colombia?.prices) {
      return res.status(502).json({
        error: 'La API no devolvió precios para Colombia.'
      });
    }

    const precios = [
      {
        tipo: 'Gasolina corriente',
        precio: colombia.prices.gasoline,
        unidad: colombia.units?.gasoline || 'galón'
      },
      {
        tipo: 'Gasolina premium',
        precio: colombia.prices.gasoline_premium,
        unidad: colombia.units?.gasoline_premium || 'galón'
      },
      {
        tipo: 'Diésel',
        precio: colombia.prices.diesel,
        unidad: colombia.units?.diesel || 'galón'
      },
      {
        tipo: 'Diésel premium',
        precio: colombia.prices.diesel_premium,
        unidad: colombia.units?.diesel_premium || 'galón'
      }
    ].filter(item => Number.isFinite(item.precio));

    res.json({
      pais: colombia.country_name,
      moneda: colombia.currency,
      fechaActualizacion: colombia.fetched_at,
      fuentes: colombia.sources,
      precios
    });
  } catch (error) {
    console.error('Error consultando API externa:', error.cause || error);

    res.status(502).json({
      error: 'No se pudo establecer conexión con la API externa.'
    });
  }
});

// API externa Pumperly: configuración de países disponibles
app.get('/api/estaciones/configuracion', async (_req, res) => {
  try {
    const respuesta = await fetch(
      'https://pumperly.com/api/stats',
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!respuesta.ok) {
      return res.status(502).json({
        error: 'No fue posible consultar los países disponibles.'
      });
    }

    const datos = await respuesta.json();

    res.json({
      paises: datos.countries,
      configuracion: datos.config,
      totales: datos.totals
    });
  } catch (error) {
    console.error('Error consultando configuración Pumperly:', error);

    res.status(502).json({
      error: 'No se pudo conectar con Pumperly.'
    });
  }
});

// API externa Pumperly: estaciones cercanas
app.get('/api/estaciones', async (req, res) => {
  try {
    const {
      lat,
      lon,
      radius_km = '5',
      fuel = 'B7',
      limit = '5'
    } = req.query;

    const latitud = Number(lat);
    const longitud = Number(lon);
    const radio = Number(radius_km);
    const cantidad = Number(limit);

    if (
      !Number.isFinite(latitud) ||
      latitud < -90 ||
      latitud > 90 ||
      !Number.isFinite(longitud) ||
      longitud < -180 ||
      longitud > 180 ||
      !Number.isFinite(radio) ||
      radio <= 0 ||
      radio > 100 ||
      !Number.isInteger(cantidad) ||
      cantidad < 1 ||
      cantidad > 20 ||
      typeof fuel !== 'string' ||
      !/^[A-Z0-9]{1,10}$/.test(fuel)
    ) {
      return res.status(400).json({
        error: 'Los parámetros de búsqueda no son válidos.'
      });
    }

    const parametros = new URLSearchParams({
      lat: String(latitud),
      lon: String(longitud),
      radius_km: String(radio),
      fuel,
      limit: String(cantidad)
    });

    const respuesta = await fetch(
      `https://pumperly.com/api/stations/nearest?${parametros}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!respuesta.ok) {
      return res.status(502).json({
        error: 'No fue posible consultar las estaciones.'
      });
    }

    const datos = await respuesta.json();

    res.json(datos);
  } catch (error) {
    console.error('Error consultando estaciones Pumperly:', error);

    res.status(502).json({
      error: 'No se pudo conectar con Pumperly.'
    });
  }
});

// API Pumperly: detectar combustibles disponibles por ubicación
app.get('/api/estaciones/combustibles', async (req, res) => {
  try {
    const {
      lat,
      lon,
      radius_km = '5'
    } = req.query;

    const latitud = Number(lat);
    const longitud = Number(lon);
    const radio = Number(radius_km);

    if (
      !Number.isFinite(latitud) ||
      latitud < -90 ||
      latitud > 90 ||
      !Number.isFinite(longitud) ||
      longitud < -180 ||
      longitud > 180 ||
      !Number.isFinite(radio) ||
      radio <= 0 ||
      radio > 100
    ) {
      return res.status(400).json({
        error: 'Las coordenadas o el radio no son válidos.'
      });
    }

    const combustibles = [
      'B7',
      'B7_PREMIUM',
      'B10',
      'B_AGRICULTURAL',
      'HVO',
      'E5',
      'E5_PREMIUM',
      'E10',
      'E5_98',
      'E98_E10',
      'LPG',
      'CNG',
      'LNG',
      'H2',
      'EV',
      'ADBLUE'
    ];

    const disponibles = [];

    for (let i = 0; i < combustibles.length; i += 4) {
      const grupo = combustibles.slice(i, i + 4);

      const resultados = await Promise.all(
        grupo.map(async fuel => {
          try {
            const parametros = new URLSearchParams({
              lat: String(latitud),
              lon: String(longitud),
              radius_km: String(radio),
              fuel,
              limit: '1'
            });

            const respuesta = await fetch(
              `https://pumperly.com/api/stations/nearest?${parametros}`,
              {
                headers: { Accept: 'application/json' },
                signal: AbortSignal.timeout(10000)
              }
            );

            if (!respuesta.ok) return null;

            const datos = await respuesta.json();

            return datos.features?.length > 0 ? fuel : null;
          } catch {
            return null;
          }
        })
      );

      disponibles.push(...resultados.filter(Boolean));
    }

    res.json({
      combustibles: disponibles
    });
  } catch (error) {
    console.error('Error consultando combustibles Pumperly:', error);

    res.status(502).json({
      error: 'No se pudieron consultar los combustibles disponibles.'
    });
  }
});

// Mock API REST de apoyo académico
app.get('/api/mock/combustibles', (_req, res) => {
  res.json([
    {
      id: 1,
      tipo: 'Gasolina corriente',
      unidad: 'galón',
      precioReferencia: 16000,
      fuente: 'Mock API académica'
    },
    {
      id: 2,
      tipo: 'Gasolina extra',
      unidad: 'galón',
      precioReferencia: 22000,
      fuente: 'Mock API académica'
    },
    {
      id: 3,
      tipo: 'ACPM',
      unidad: 'galón',
      precioReferencia: 10500,
      fuente: 'Mock API académica'
    }
  ]);
});

// Manejo general de errores
app.use((err, _req, res, _next) => {
  console.error(err);

  res.status(500).json({
    error: 'Error interno del servidor.'
  });
});

// Conectar MongoDB antes de iniciar el servidor
async function iniciarServidor() {
  try {
    await conectarDB();

    const port = Number(process.env.PORT || 3000);

    app.listen(port, () => {
      console.log(`API Control Combustible escuchando en el puerto ${port}`);
    });
  } catch (error) {
    console.error('No fue posible iniciar el servidor:', error.message);
    process.exit(1);
  }
}

iniciarServidor();
