import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  HttpError,
  actualizarVentaDb,
  addAuthorizedAdminDb,
  createBlogPostDb,
  createProductoDb,
  getFullErpDatabase,
  getPublicCatalogoSnapshot,
  registrarMovimientoDb,
  registrarVentaDb,
  removeAuthorizedAdminDb,
  resetDatabaseToSeedDb,
  round2,
  updateBlogPostDb,
  updateConfiguracionDb,
  updateContenidoWebDb,
  updateProductoDb,
} from './src/db/repository.ts';
import { requireAdminAuth, type AuthenticatedRequest } from './src/middleware/auth.ts';
import type { AdvisorResponse, OperacionVenta, Producto } from './src/types/erp.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message: string;
}): express.RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 1000) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const current = hits.get(key);
    if (!current || current.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.max));
      res.setHeader('X-RateLimit-Remaining', String(options.max - 1));
      next();
      return;
    }
    current.count += 1;
    const remaining = Math.max(0, options.max - current.count);
    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    if (current.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: options.message });
      return;
    }
    next();
  };
}

function verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'video/mp4') {
    return buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimeType === 'video/webm') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  return false;
}

function handleRouteError(res: express.Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(fallbackMessage, err);
  res.status(500).json({ error: fallbackMessage });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });
  app.use(express.json({ limit: '12mb' }));

  const advisorRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 15,
    message: 'Has superado el límite de consultas por minuto. Espera unos segundos para continuar.',
  });

  ensureUploadsDir();

  // Serve locally uploaded media files with strict anti-XSS headers (no script execution)
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      next();
    },
    express.static(UPLOADS_DIR)
  );

  // Public decoupled snapshot (/data/catalogo.json) backed by Cloud SQL PostgreSQL
  app.get('/data/catalogo.json', async (_req, res) => {
    try {
      const snapshot = await getPublicCatalogoSnapshot();
      res.json(snapshot);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo cargar el catálogo público.');
    }
  });

  // Dynamic XML Sitemap for public storefront, catalog, and technical blog articles
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const snapshot = await getPublicCatalogoSnapshot();
      const baseUrl =
        process.env.APP_URL?.trim().replace(/\/$/, '') ||
        `${req.protocol}://${req.get('host')}`;
      const staticPaths = ['/', '/catalogo', '/blog'];
      const blogPaths = (snapshot.blog_posts ?? []).map(
        (b) => `/blog/${encodeURIComponent(b.slug)}`
      );
      const productPaths = snapshot.productos.map(
        (p) => `/catalogo?sku=${encodeURIComponent(p.sku)}`
      );

      const xmlEscape = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const urls = [...staticPaths, ...blogPaths, ...productPaths]
        .map((p) => `  <url><loc>${xmlEscape(`${baseUrl}${p}`)}</loc></url>`)
        .join('\n');

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
      );
    } catch (err) {
      handleRouteError(res, err, 'No se pudo generar el mapa del sitio.');
    }
  });

  // Public AI Technical Advisor endpoint (Gemini API server-side + rate limit)
  app.post('/api/asesor', advisorRateLimiter, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'El asesor virtual requiere configurar GEMINI_API_KEY en el servidor.',
      });
      return;
    }

    const { message, history } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
    };

    const userMessage = message?.trim() || '';
    if (!userMessage) {
      res.status(400).json({ error: 'Escribe una consulta para el asesor técnico.' });
      return;
    }
    if (userMessage.length > 1200) {
      res.status(400).json({ error: 'La consulta excede el límite de 1200 caracteres.' });
      return;
    }

    let snapshot;
    try {
      snapshot = await getPublicCatalogoSnapshot();
    } catch (err) {
      handleRouteError(res, err, 'No se pudo obtener el catálogo para el asesor técnico.');
      return;
    }

    const tc = snapshot.configuracion.tipo_cambio_usd_pen;
    const activeProducts = snapshot.productos;
    const catalogContext = activeProducts.map((p) => ({
      sku: p.sku,
      nombre: p.nombre,
      categoria: p.categoria,
      marca: p.marca,
      potencia_hp: p.potencia_hp,
      voltaje: p.voltaje,
      caudal_max_lmin: p.caudal_max,
      altura_max_m: p.altura_max,
      succion_descarga: p.succion_descarga,
      aplicaciones: p.aplicaciones,
      precio_usd: p.precio_usd,
      precio_pen: round2(p.precio_usd * tc),
      stock_actual: p.stock_actual,
      estado_stock: p.estado_stock,
      es_kit: p.es_kit,
      incluye_kit: p.incluye_kit,
      accesorios_recomendados: p.accesorios_recomendados,
      descripcion: p.descripcion,
    }));

    const blogSummary = (snapshot.blog_posts ?? [])
      .map((b) => `- ${b.titulo} (${b.categoria}): ${b.resumen}`)
      .join('\n');

    const systemInstruction = [
      `Eres el Asesor Técnico Virtual de ${snapshot.contenido_web.razon_social} (RUC ${snapshot.contenido_web.ruc}), especialista en electrobombas, bombas sumergibles, sistemas de presión constante, kits hidroneumáticos, motobombas y accesorios en Perú.`,
      `Tipo de cambio actual del catálogo: S/ ${tc.toFixed(3)} por USD. Todos los precios incluyen IGV (18%).`,
      `Garantía y logística: ${snapshot.contenido_web.garantia_texto}. Almacén en ${snapshot.contenido_web.direccion_almacen}. Medios de pago: ${snapshot.contenido_web.bancos_texto}.`,
      'REGLAS ESTRICTAS:',
      '1. Responde únicamente en español claro, técnico y directo (máximo 140 palabras por respuesta).',
      '2. Recomienda SOLO equipos que existan en el CATÁLOGO ACTIVO proporcionado abajo, citando exactamente su nombre, SKU, potencia, precio aproximado en Soles (S/) y USD, y disponibilidad de stock.',
      '3. Si el usuario da pocos datos (por ejemplo no indica pisos/altura, caudal o voltaje monofásico/trifásico), da una recomendación preliminar y hazle 1 pregunta técnica breve para afinar el cálculo.',
      '4. No inventes especificaciones ni SKUs fuera del catálogo. Si ningún equipo exacto aplica, sugiere el más cercano o recomienda contactar por WhatsApp con un ingeniero.',
      '5. En skus_recomendados devuelve entre 0 y 3 SKUs exactos del catálogo que correspondan a tu respuesta.',
      '6. En preguntas_sugeridas devuelve 2 preguntas cortas de seguimiento que el cliente pueda hacer a continuación.',
      '',
      'CATÁLOGO ACTIVO SERGEL PERÚ (JSON):',
      JSON.stringify(catalogContext),
      '',
      'GUÍAS DEL BLOG TÉCNICO:',
      blogSummary || 'Sin artículos adicionales.',
    ].join('\n');

    const sanitizedHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter(
            (h) =>
              (h.role === 'user' || h.role === 'model') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0
          )
          .map((h) => ({
            role: h.role,
            parts: [{ text: h.text.trim().slice(0, 1000) }],
          }))
      : [];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const schemaConfig = {
        systemInstruction,
        responseMimeType: 'application/json' as const,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            respuesta: {
              type: Type.STRING,
              description: 'Respuesta técnica clara en español basada en el catálogo de Sergel Perú.',
            },
            skus_recomendados: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Lista de hasta 3 SKUs exactos del catálogo recomendados al cliente.',
            },
            preguntas_sugeridas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Lista de 2 preguntas breves de seguimiento para el usuario.',
            },
          },
          required: ['respuesta', 'skus_recomendados', 'preguntas_sugeridas'],
        },
      };

      const contents = [
        ...sanitizedHistory,
        { role: 'user' as const, parts: [{ text: userMessage }] },
      ];

      const attempts: Array<{ model: string; thinkingLevel?: ThinkingLevel; delayMs: number }> = [
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 600 },
        { model: 'gemini-3.5-flash-lite', delayMs: 400 },
      ];

      let responseText = '';
      let lastErr: unknown = null;

      for (const attempt of attempts) {
        if (attempt.delayMs > 0) {
          await new Promise((r) => setTimeout(r, attempt.delayMs));
        }
        try {
          const response = await ai.models.generateContent({
            model: attempt.model,
            contents,
            config: {
              ...schemaConfig,
              ...(attempt.thinkingLevel
                ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } }
                : {}),
            },
          });
          responseText = (response.text ?? '').trim();
          if (responseText) {
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isTransient =
            msg.includes('503') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('high demand') ||
            msg.includes('ECONNRESET') ||
            msg.includes('fetch failed');
          if (!isTransient) {
            throw err;
          }
        }
      }

      if (lastErr || !responseText) {
        throw lastErr ?? new Error('Respuesta vacía del modelo.');
      }

      const parsed = JSON.parse(responseText) as Partial<AdvisorResponse>;
      const validSkuSet = new Set(activeProducts.map((p) => p.sku));
      const skus = Array.isArray(parsed.skus_recomendados)
        ? parsed.skus_recomendados
            .map((s) => String(s).trim().toUpperCase())
            .filter((s) => validSkuSet.has(s))
            .slice(0, 3)
        : [];
      const sugerencias = Array.isArray(parsed.preguntas_sugeridas)
        ? parsed.preguntas_sugeridas
            .map((q) => String(q).trim())
            .filter(Boolean)
            .slice(0, 3)
        : [];

      const payload: AdvisorResponse = {
        respuesta:
          typeof parsed.respuesta === 'string' && parsed.respuesta.trim()
            ? parsed.respuesta.trim()
            : 'No pude generar una recomendación en este momento. Por favor consulta con nuestro equipo técnico por WhatsApp.',
        skus_recomendados: skus,
        preguntas_sugeridas: sugerencias,
      };
      res.json(payload);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Error al consultar al asesor IA.';
      console.error('Gemini advisor error:', rawMsg);

      let friendly = 'No se pudo obtener respuesta del asesor IA en este momento.';
      let status = 502;
      if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand')) {
        status = 503;
        friendly =
          'El servicio de IA está experimentando alta demanda temporal. Intenta nuevamente en unos segundos o escríbenos por WhatsApp.';
      } else if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
        status = 429;
        friendly =
          'Se alcanzó el límite temporal de consultas del asesor IA. Intenta nuevamente en unos momentos.';
      } else if (
        rawMsg.includes('API_KEY_INVALID') ||
        rawMsg.includes('PERMISSION_DENIED') ||
        rawMsg.includes('403')
      ) {
        status = 403;
        friendly =
          'La clave de Gemini API no es válida o no tiene permisos activos en Configuración > Secrets.';
      }

      res.status(status).json({ error: friendly });
    }
  });

  // All /api/erp/* routes verify Firebase ID token + PostgreSQL admin authorization
  app.use('/api/erp', requireAdminAuth);

  app.get('/api/erp/bootstrap', async (req: AuthenticatedRequest, res) => {
    try {
      const data = await getFullErpDatabase(req.adminEmail);
      res.json(data);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo cargar los datos del Mini-ERP.');
    }
  });

  app.post('/api/erp/admins', async (req: AuthenticatedRequest, res) => {
    try {
      const { email } = (req.body ?? {}) as { email?: string };
      const admins = await addAuthorizedAdminDb(email ?? '', req.adminEmail || 'admin');
      res.status(201).json({ authorized_admins: admins });
    } catch (err) {
      handleRouteError(res, err, 'No se pudo autorizar el correo administrativo.');
    }
  });

  app.delete('/api/erp/admins', async (req: AuthenticatedRequest, res) => {
    try {
      const { email } = (req.body ?? {}) as { email?: string };
      const admins = await removeAuthorizedAdminDb(email ?? '', req.adminEmail || '');
      res.json({ authorized_admins: admins });
    } catch (err) {
      handleRouteError(res, err, 'No se pudo revocar el acceso del correo.');
    }
  });

  app.put('/api/erp/configuracion', async (req, res) => {
    try {
      const result = await updateConfiguracionDb(req.body ?? {});
      res.json(result);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo actualizar la configuración global.');
    }
  });

  app.post('/api/erp/productos', async (req: AuthenticatedRequest, res) => {
    try {
      const nuevo = await createProductoDb(
        (req.body ?? {}) as Partial<Producto>,
        req.adminEmail || 'admin'
      );
      res.status(201).json(nuevo);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo crear el equipo en el catálogo.');
    }
  });

  app.put('/api/erp/productos/:id', async (req, res) => {
    try {
      const updated = await updateProductoDb(
        Number(req.params.id),
        (req.body ?? {}) as Partial<Producto>
      );
      res.json(updated);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo actualizar el producto.');
    }
  });

  app.post('/api/erp/movimientos', async (req: AuthenticatedRequest, res) => {
    try {
      const result = await registrarMovimientoDb(req.body ?? {}, req.adminEmail || 'admin');
      res.status(201).json(result);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo registrar el movimiento de Kardex.');
    }
  });

  app.post('/api/erp/ventas', async (req: AuthenticatedRequest, res) => {
    try {
      const result = await registrarVentaDb(req.body ?? {}, req.adminEmail || 'admin');
      res.status(201).json(result);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo registrar la operación de venta.');
    }
  });

  app.patch('/api/erp/ventas/:id', async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await actualizarVentaDb(
        Number(req.params.id),
        (req.body ?? {}) as {
          abono_monto?: number;
          numero_operacion_banco?: string;
          estado_sunat?: OperacionVenta['estado_sunat'];
          tipo_comprobante?: OperacionVenta['tipo_comprobante'];
          serie_correlativo_sunat?: string | null;
          fecha_emision_sunat?: string | null;
          pdf_comprobante_url?: string | null;
        },
        req.adminEmail || 'admin'
      );
      res.json(updated);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo actualizar la cobranza o comprobante SUNAT.');
    }
  });

  app.post('/api/erp/blog', async (req, res) => {
    try {
      const post = await createBlogPostDb(req.body ?? {});
      res.status(201).json(post);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo publicar el artículo técnico.');
    }
  });

  app.patch('/api/erp/blog/:id', async (req, res) => {
    try {
      const post = await updateBlogPostDb(Number(req.params.id), req.body ?? {});
      res.json(post);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo actualizar el artículo técnico.');
    }
  });

  app.put('/api/erp/contenido-web', async (req, res) => {
    try {
      const result = await updateContenidoWebDb(req.body ?? {});
      res.json(result);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo actualizar el contenido web.');
    }
  });

  // Protected media upload endpoint: raster images and MP4/WebM only (SVG blocked to prevent stored XSS)
  app.post('/api/erp/media/upload', async (req, res) => {
    try {
      const { filename, mimeType, dataBase64, folder } = (req.body ?? {}) as {
        filename?: string;
        mimeType?: string;
        dataBase64?: string;
        folder?: string;
      };

      const ALLOWED_MIMES = new Map<string, string>([
        ['image/jpeg', '.jpg'],
        ['image/png', '.png'],
        ['image/webp', '.webp'],
        ['video/mp4', '.mp4'],
        ['video/webm', '.webm'],
      ]);

      if (!dataBase64 || !mimeType || !ALLOWED_MIMES.has(mimeType)) {
        res.status(400).json({ error: 'Formato de archivo no permitido (use JPG, PNG, WebP, MP4 o WebM).' });
        return;
      }

      const base64Clean = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
      const buffer = Buffer.from(base64Clean, 'base64');
      if (buffer.length === 0 || buffer.length > 9 * 1024 * 1024) {
        res.status(400).json({ error: 'El archivo excede el límite de 9 MB.' });
        return;
      }

      if (!verifyMagicBytes(buffer, mimeType)) {
        res.status(400).json({
          error: 'El contenido del archivo no coincide con un formato de imagen o video válido.',
        });
        return;
      }

      const ext = ALLOWED_MIMES.get(mimeType)!;
      const baseName = (filename || 'archivo')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .slice(0, 40);
      const safeName = `${baseName || 'media'}-${Date.now()}${ext}`;
      const safeFolder =
        (folder || 'productos').replace(/[^a-z0-9-_]/gi, '').toLowerCase() || 'productos';

      const bunnyZone = process.env.BUNNY_STORAGE_ZONE?.trim();
      const bunnyKey = process.env.BUNNY_STORAGE_API_KEY?.trim();
      const bunnyPullZone = process.env.BUNNY_PULL_ZONE_URL?.trim()?.replace(/\/$/, '');

      if (bunnyZone && bunnyKey && bunnyPullZone) {
        const targetUrl = `https://storage.bunnycdn.com/${bunnyZone}/${safeFolder}/${safeName}`;
        const uploadRes = await fetch(targetUrl, {
          method: 'PUT',
          headers: {
            AccessKey: bunnyKey,
            'Content-Type': 'application/octet-stream',
          },
          body: buffer,
        });
        if (!uploadRes.ok) {
          res.status(502).json({ error: 'No se pudo subir el archivo a Bunny.net Storage.' });
          return;
        }
        res.status(201).json({
          url: `${bunnyPullZone}/${safeFolder}/${safeName}`,
          storage: 'bunny',
        });
        return;
      }

      ensureUploadsDir();
      const localFolder = path.resolve(UPLOADS_DIR, safeFolder);
      if (!localFolder.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Carpeta de destino inválida.' });
        return;
      }
      if (!fs.existsSync(localFolder)) {
        fs.mkdirSync(localFolder, { recursive: true });
      }
      const targetFile = path.resolve(localFolder, safeName);
      if (!targetFile.startsWith(localFolder + path.sep)) {
        res.status(400).json({ error: 'Nombre de archivo inválido.' });
        return;
      }
      fs.writeFileSync(targetFile, buffer);
      res.status(201).json({
        url: `/uploads/${safeFolder}/${safeName}`,
        storage: 'local',
      });
    } catch (err) {
      handleRouteError(res, err, 'No se pudo subir el archivo multimedia.');
    }
  });

  app.post('/api/erp/reset-demo', async (req: AuthenticatedRequest, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(403).json({
        error: 'La restauración de datos demo está deshabilitada en entorno de producción.',
      });
      return;
    }
    const { confirm } = (req.body ?? {}) as { confirm?: string };
    if (confirm !== 'RESTAURAR') {
      res.status(400).json({
        error: 'Se requiere confirmación explícita para restaurar los datos demo.',
      });
      return;
    }
    try {
      const freshDb = await resetDatabaseToSeedDb(req.adminEmail || 'admin');
      res.json(freshDb);
    } catch (err) {
      handleRouteError(res, err, 'No se pudo restaurar la base de datos de demostración.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/uploads/') ||
        req.path.startsWith('/data/')
      ) {
        res.status(404).json({ error: 'Recurso no encontrado.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sergel Perú server listening on http://localhost:${PORT}`);
  });
}

startServer();
