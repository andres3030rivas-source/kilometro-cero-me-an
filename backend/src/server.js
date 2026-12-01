import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import { pool } from './db.js';
import { autenticar } from './auth.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: (process.env.FRONTEND_ORIGIN || 'http://localhost:4200').split(','), credentials: false }));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, database: 'MySQL' }); }
  catch { res.status(503).json({ ok: false, error: 'Base de datos no disponible.' }); }
});

// El UID siempre se obtiene del token verificado; nunca se acepta del cuerpo del cliente.
app.get('/api/tanqueos', autenticar, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, fecha, litros, precioPorLitro, odometro, costoCarga, consumo, costoPorKm
       FROM tanqueos WHERE uid = ? ORDER BY odometro ASC, fecha ASC`, [req.usuario.uid]);
    res.json(rows.map(r => ({ ...r, id: String(r.id), fecha: r.fecha.toISOString?.().slice(0,10) || String(r.fecha).slice(0,10), uid: req.usuario.uid })));
  } catch (e) { next(e); }
});

app.post('/api/tanqueos', autenticar, async (req, res, next) => {
  try {
    const { fecha, litros, precioPorLitro, odometro, costoCarga, consumo, costoPorKm } = req.body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') || ![litros, precioPorLitro, odometro, costoCarga].every(v => Number.isFinite(Number(v))) || Number(litros) <= 0 || Number(precioPorLitro) <= 0 || Number(odometro) < 0) {
      return res.status(400).json({ error: 'Datos del tanqueo inválidos.' });
    }
    const [result] = await pool.execute(
      `INSERT INTO tanqueos (uid, fecha, litros, precioPorLitro, odometro, costoCarga, consumo, costoPorKm)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.usuario.uid, fecha, litros, precioPorLitro, odometro, costoCarga, consumo ?? null, costoPorKm ?? null]);
    res.status(201).json({ id: result.insertId });
  } catch (e) { next(e); }
});

app.delete('/api/tanqueos/:id', autenticar, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'ID inválido.' });
    const [result] = await pool.execute('DELETE FROM tanqueos WHERE id = ? AND uid = ?', [req.params.id, req.usuario.uid]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Registro no encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

app.get('/api/reporte', autenticar, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) AS totalRegistros, MAX(fecha) AS ultimoRegistro
       FROM tanqueos WHERE uid = ?`, [req.usuario.uid]);
    res.json({ nombre: req.usuario.nombre, correo: req.usuario.email, totalRegistros: rows[0].totalRegistros,
      ultimoRegistro: rows[0].ultimoRegistro ? new Date(rows[0].ultimoRegistro).toISOString().slice(0,10) : null });
  } catch (e) { next(e); }
});

// API REST externa: precios de combustibles en Colombia
app.get('/api/precios-externos', async (_req, res) => {
  try {
    const respuesta = await fetch('https://openvan.camp/api/fuel/prices?source=control-combustible', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });

    if (!respuesta.ok) {
      return res.status(502).json({ error: 'No fue posible consultar la API externa.' });
    }

    const resultado = await respuesta.json();
    const colombia = resultado?.data?.CO;

    if (!colombia?.prices) {
      return res.status(502).json({ error: 'La API no devolvi� precios para Colombia.' });
    }

    const precios = [
      { tipo: 'Gasolina corriente', precio: colombia.prices.gasoline, unidad: colombia.units?.gasoline || 'gal�n' },
      { tipo: 'Gasolina premium', precio: colombia.prices.gasoline_premium, unidad: colombia.units?.gasoline_premium || 'gal�n' },
      { tipo: 'Di�sel', precio: colombia.prices.diesel, unidad: colombia.units?.diesel || 'gal�n' },
      { tipo: 'Di�sel premium', precio: colombia.prices.diesel_premium, unidad: colombia.units?.diesel_premium || 'gal�n' }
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
    res.status(502).json({ error: 'No se pudo establecer conexi�n con la API externa.' });
  }
});

// API externa Pumperly: configuraci�n de pa�ses disponibles
app.get('/api/estaciones/configuracion', async (_req, res) => {
  try {
    const respuesta = await fetch('https://pumperly.com/api/stats', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });

    if (!respuesta.ok) {
      return res.status(502).json({
        error: 'No fue posible consultar los pa�ses disponibles.'
      });
    }

    const datos = await respuesta.json();

    res.json({
      paises: datos.countries,
      configuracion: datos.config,
      totales: datos.totals
    });
  } catch (error) {
    console.error('Error consultando configuraci�n Pumperly:', error);
    res.status(502).json({
      error: 'No se pudo conectar con Pumperly.'
    });
  }
});

// API externa Pumperly: estaciones cercanas
app.get('/api/estaciones', async (req, res) => {
  try {
    const { lat, lon, radius_km = '5', fuel = 'B7', limit = '5' } = req.query;

    const latitud = Number(lat);
    const longitud = Number(lon);
    const radio = Number(radius_km);
    const cantidad = Number(limit);

    if (
      !Number.isFinite(latitud) || latitud < -90 || latitud > 90 ||
      !Number.isFinite(longitud) || longitud < -180 || longitud > 180 ||
      !Number.isFinite(radio) || radio <= 0 || radio > 100 ||
      !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20 ||
      typeof fuel !== 'string' || !/^[A-Z0-9]{1,10}$/.test(fuel)
    ) {
      return res.status(400).json({
        error: 'Los par�metros de b�squeda no son v�lidos.'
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

// API Pumperly: detectar combustibles disponibles por ubicaci�n
app.get('/api/estaciones/combustibles', async (req, res) => {
  try {
    const { lat, lon, radius_km = '5' } = req.query;

    const latitud = Number(lat);
    const longitud = Number(lon);
    const radio = Number(radius_km);

    if (
      !Number.isFinite(latitud) || latitud < -90 || latitud > 90 ||
      !Number.isFinite(longitud) || longitud < -180 || longitud > 180 ||
      !Number.isFinite(radio) || radio <= 0 || radio > 100
    ) {
      return res.status(400).json({
        error: 'Las coordenadas o el radio no son v�lidos.'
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
        grupo.map(async (fuel) => {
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


// Mock API REST de apoyo académico para el ejercicio de combustible (datos de demostración, no precios oficiales).
app.get('/api/mock/combustibles', (_req, res) => res.json([
  { id: 1, tipo: 'Gasolina corriente', unidad: 'galón', precioReferencia: 16000, fuente: 'Mock API académica' },
  { id: 2, tipo: 'Gasolina extra', unidad: 'galón', precioReferencia: 22000, fuente: 'Mock API académica' },
  { id: 3, tipo: 'ACPM', unidad: 'galón', precioReferencia: 10500, fuente: 'Mock API académica' }
]));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`API Control Combustible en http://localhost:${port}`));
