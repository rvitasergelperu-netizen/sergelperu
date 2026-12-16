import fs from 'fs';
import path from 'path';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { INITIAL_DB } from '../data/seed.ts';
import type {
  AplicacionWizard,
  AuthorizedAdmin,
  BlogPost,
  CatalogoSnapshot,
  CategoriaBomba,
  ConfiguracionGlobal,
  ContenidoWeb,
  ErpDatabase,
  EstadoCobro,
  EstadoStock,
  EstadoSunat,
  MarcaBomba,
  MovimientoInventario,
  OperacionDetalle,
  OperacionVenta,
  Producto,
  TipoComprobante,
  TipoDocCliente,
  TipoMovimiento,
  VoltajeBomba,
} from '../types/erp.ts';
import { db, type DbOrTx } from './index.ts';
import {
  authorizedAdmins,
  blogPosts,
  configuracionGlobal,
  contenidoWeb,
  movimientosInventario,
  operacionesDetalle,
  operacionesVenta,
  productos,
  users,
} from './schema.ts';

import {
  HttpError,
  aggregateSaleItems,
  applyStockMovement,
  computeAbonoState,
  computeSaleFinancials,
  parseNonNegativeFinite,
  parseOptionalNullableNonNegative,
  round2,
  sanitizeSafeMediaUrl,
  validateStockAvailability,
} from './erpLogic.ts';

export { HttpError, round2 };

function mapConfigRow(row: typeof configuracionGlobal.$inferSelect): ConfiguracionGlobal {
  return {
    id: row.id,
    tipo_cambio_usd_pen: row.tipoCambioUsdPen,
    whatsapp_ventas: row.whatsappVentas,
    margen_minimo_pct: row.margenMinimoPct,
    mensaje_base_wa: row.mensajeBaseWa,
    updated_at: row.updatedAt,
  };
}

function mapContenidoRow(row: typeof contenidoWeb.$inferSelect): ContenidoWeb {
  return {
    hero_etiqueta: row.heroEtiqueta,
    hero_titulo: row.heroTitulo,
    hero_subtitulo: row.heroSubtitulo,
    hero_imagen_url: row.heroImagenUrl,
    razon_social: row.razonSocial,
    ruc: row.ruc,
    garantia_texto: row.garantiaTexto,
    bancos_texto: row.bancosTexto,
    direccion_almacen: row.direccionAlmacen,
    facebook_url: row.facebookUrl ?? undefined,
  };
}

function mapProductoRow(row: typeof productos.$inferSelect): Producto {
  return {
    id: row.id,
    sku: row.sku,
    nombre: row.nombre,
    slug: row.slug,
    categoria: row.categoria as CategoriaBomba,
    marca: row.marca as MarcaBomba,
    potencia_hp: row.potenciaHp,
    voltaje: row.voltaje as VoltajeBomba,
    caudal_max: row.caudalMax,
    altura_max: row.alturaMax,
    succion_descarga: row.succionDescarga,
    amperaje: row.amperaje,
    tipo_impulsor: row.tipoImpulsor,
    aplicaciones: (row.aplicaciones ?? []) as AplicacionWizard[],
    precio_usd: row.precioUsd,
    costo_usd: row.costoUsd,
    stock_actual: row.stockActual,
    stock_minimo: row.stockMinimo,
    estado_stock: row.estadoStock as EstadoStock,
    descripcion: row.descripcion,
    ficha_pdf_url: row.fichaPdfUrl,
    imagen_url: row.imagenUrl ?? undefined,
    video_url: row.videoUrl ?? undefined,
    es_kit: row.esKit,
    incluye_kit: row.incluyeKit ?? [],
    accesorios_recomendados: row.accesoriosRecomendados ?? [],
    activo: row.activo,
    created_at: row.createdAt,
  };
}

function mapMovimientoRow(row: typeof movimientosInventario.$inferSelect): MovimientoInventario {
  return {
    id: row.id,
    producto_id: row.productoId,
    sku: row.sku,
    producto_nombre: row.productoNombre,
    tipo_movimiento: row.tipoMovimiento as TipoMovimiento,
    cantidad: row.cantidad,
    stock_resultante: row.stockResultante,
    costo_unitario_usd: row.costoUnitarioUsd,
    tipo_cambio: row.tipoCambio,
    documento_referencia: row.documentoReferencia,
    observaciones: row.observaciones,
    usuario: row.usuario,
    fecha_movimiento: row.fechaMovimiento,
  };
}

function mapDetalleRow(row: typeof operacionesDetalle.$inferSelect): OperacionDetalle {
  return {
    id: row.id,
    producto_id: row.productoId,
    sku: row.sku,
    nombre: row.nombre,
    cantidad: row.cantidad,
    precio_unitario_usd: row.precioUnitarioUsd,
    precio_unitario_pen: row.precioUnitarioPen,
    subtotal_pen: row.subtotalPen,
  };
}

function mapVentaRow(
  row: typeof operacionesVenta.$inferSelect,
  detalles: OperacionDetalle[]
): OperacionVenta {
  return {
    id: row.id,
    codigo_operacion: row.codigoOperacion,
    cliente_nombre_razon: row.clienteNombreRazon,
    cliente_tipo_doc: row.clienteTipoDoc as TipoDocCliente,
    cliente_num_doc: row.clienteNumDoc,
    cliente_telefono: row.clienteTelefono,
    direccion_envio: row.direccionEnvio,
    condicion_pago: row.condicionPago as 'CONTADO' | 'CREDITO',
    dias_credito: row.diasCredito ?? undefined,
    fecha_vencimiento: row.fechaVencimiento,
    numero_operacion_banco: row.numeroOperacionBanco ?? undefined,
    moneda: (row.moneda === 'USD' ? 'USD' : 'PEN'),
    tipo_cambio: row.tipoCambio,
    total_operacion: row.totalOperacion,
    monto_pagado: row.montoPagado,
    estado_cobro: row.estadoCobro as EstadoCobro,
    estado_sunat: row.estadoSunat as EstadoSunat,
    tipo_comprobante: row.tipoComprobante as TipoComprobante,
    serie_correlativo_sunat: row.serieCorrelativoSunat,
    fecha_emision_sunat: row.fechaEmisionSunat,
    pdf_comprobante_url: row.pdfComprobanteUrl ?? undefined,
    created_at: row.createdAt,
    detalles,
  };
}

function mapBlogRow(row: typeof blogPosts.$inferSelect): BlogPost {
  return {
    id: row.id,
    slug: row.slug,
    titulo: row.titulo,
    categoria: row.categoria,
    resumen: row.resumen,
    contenido: row.contenido ?? [],
    imagen_url: row.imagenUrl ?? undefined,
    productos_relacionados: row.productosRelacionados ?? [],
    tiempo_lectura: row.tiempoLectura,
    autor: row.autor,
    fecha_publicacion: row.fechaPublicacion,
    publicado: row.publicado,
    destacado: row.destacado,
  };
}

function loadSeedSourceFromDiskOrDefaults(): ErpDatabase {
  const legacyDbPath = path.resolve(process.cwd(), 'data', 'db.json');
  try {
    if (fs.existsSync(legacyDbPath)) {
      const parsed = JSON.parse(fs.readFileSync(legacyDbPath, 'utf-8')) as Partial<ErpDatabase>;
      if (parsed && parsed.configuracion && Array.isArray(parsed.productos) && parsed.productos.length > 0) {
        const mergedContent: ContenidoWeb = {
          ...INITIAL_DB.contenido_web,
          ...(parsed.contenido_web ?? {}),
        };
        if (
          !mergedContent.hero_imagen_url ||
          mergedContent.hero_imagen_url === '/src/assets/images/hero_bombas_sergel_1797275634297.jpg'
        ) {
          mergedContent.hero_imagen_url = INITIAL_DB.contenido_web.hero_imagen_url;
        }
        return {
          configuracion: parsed.configuracion,
          contenido_web: mergedContent,
          productos: parsed.productos,
          movimientos: Array.isArray(parsed.movimientos) ? parsed.movimientos : [],
          ventas: Array.isArray(parsed.ventas) ? parsed.ventas : [],
          blog_posts: Array.isArray(parsed.blog_posts) && parsed.blog_posts.length > 0
            ? parsed.blog_posts
            : structuredClone(INITIAL_DB.blog_posts),
        };
      }
    }
  } catch (err) {
    console.warn('Could not read legacy data/db.json during Cloud SQL seed, falling back to INITIAL_DB:', err);
  }
  return structuredClone(INITIAL_DB);
}

async function syncSerialSequences(tx: DbOrTx): Promise<void> {
  await tx.execute(
    sql`SELECT setval(pg_get_serial_sequence('productos', 'id'), COALESCE((SELECT MAX(id) FROM productos), 1), true)`
  );
  await tx.execute(
    sql`SELECT setval(pg_get_serial_sequence('movimientos_inventario', 'id'), COALESCE((SELECT MAX(id) FROM movimientos_inventario), 1), true)`
  );
  await tx.execute(
    sql`SELECT setval(pg_get_serial_sequence('operaciones_venta', 'id'), COALESCE((SELECT MAX(id) FROM operaciones_venta), 1), true)`
  );
  await tx.execute(
    sql`SELECT setval(pg_get_serial_sequence('operaciones_detalle', 'id'), COALESCE((SELECT MAX(id) FROM operaciones_detalle), 1), true)`
  );
  await tx.execute(
    sql`SELECT setval(pg_get_serial_sequence('blog_posts', 'id'), COALESCE((SELECT MAX(id) FROM blog_posts), 1), true)`
  );
}

async function insertErpDataset(tx: DbOrTx, dataset: ErpDatabase): Promise<void> {
  await tx.insert(configuracionGlobal).values({
    id: 1,
    tipoCambioUsdPen: dataset.configuracion.tipo_cambio_usd_pen,
    whatsappVentas: dataset.configuracion.whatsapp_ventas,
    margenMinimoPct: dataset.configuracion.margen_minimo_pct,
    mensajeBaseWa: dataset.configuracion.mensaje_base_wa,
    updatedAt: dataset.configuracion.updated_at,
  });

  await tx.insert(contenidoWeb).values({
    id: 1,
    heroEtiqueta: dataset.contenido_web.hero_etiqueta,
    heroTitulo: dataset.contenido_web.hero_titulo,
    heroSubtitulo: dataset.contenido_web.hero_subtitulo,
    heroImagenUrl: dataset.contenido_web.hero_imagen_url,
    razonSocial: dataset.contenido_web.razon_social,
    ruc: dataset.contenido_web.ruc,
    garantiaTexto: dataset.contenido_web.garantia_texto,
    bancosTexto: dataset.contenido_web.bancos_texto,
    direccionAlmacen: dataset.contenido_web.direccion_almacen,
    facebookUrl: dataset.contenido_web.facebook_url ?? null,
  });

  if (dataset.productos.length > 0) {
    await tx.insert(productos).values(
      dataset.productos.map((p) => ({
        id: p.id,
        sku: p.sku,
        nombre: p.nombre,
        slug: p.slug,
        categoria: p.categoria,
        marca: p.marca,
        potenciaHp: p.potencia_hp,
        voltaje: p.voltaje,
        caudalMax: p.caudal_max,
        alturaMax: p.altura_max,
        succionDescarga: p.succion_descarga,
        amperaje: p.amperaje,
        tipoImpulsor: p.tipo_impulsor,
        aplicaciones: p.aplicaciones ?? ['domestico'],
        precioUsd: p.precio_usd,
        costoUsd: p.costo_usd,
        stockActual: p.stock_actual,
        stockMinimo: p.stock_minimo,
        estadoStock: p.estado_stock,
        descripcion: p.descripcion,
        fichaPdfUrl: p.ficha_pdf_url,
        imagenUrl: p.imagen_url ?? null,
        videoUrl: p.video_url ?? null,
        esKit: p.es_kit,
        incluyeKit: p.incluye_kit ?? [],
        accesoriosRecomendados: p.accesorios_recomendados ?? [],
        activo: p.activo,
        createdAt: p.created_at,
      }))
    );
  }

  if (dataset.movimientos.length > 0) {
    await tx.insert(movimientosInventario).values(
      dataset.movimientos.map((m) => ({
        id: m.id,
        productoId: m.producto_id,
        sku: m.sku,
        productoNombre: m.producto_nombre,
        tipoMovimiento: m.tipo_movimiento,
        cantidad: m.cantidad,
        stockResultante: m.stock_resultante,
        costoUnitarioUsd: m.costo_unitario_usd,
        tipoCambio: m.tipo_cambio,
        documentoReferencia: m.documento_referencia,
        observaciones: m.observaciones,
        usuario: m.usuario,
        fechaMovimiento: m.fecha_movimiento,
      }))
    );
  }

  if (dataset.ventas.length > 0) {
    await tx.insert(operacionesVenta).values(
      dataset.ventas.map((v) => ({
        id: v.id,
        codigoOperacion: v.codigo_operacion,
        clienteNombreRazon: v.cliente_nombre_razon,
        clienteTipoDoc: v.cliente_tipo_doc,
        clienteNumDoc: v.cliente_num_doc,
        clienteTelefono: v.cliente_telefono,
        direccionEnvio: v.direccion_envio,
        condicionPago: v.condicion_pago,
        diasCredito: v.dias_credito ?? null,
        fechaVencimiento: v.fecha_vencimiento,
        numeroOperacionBanco: v.numero_operacion_banco ?? null,
        moneda: v.moneda,
        tipoCambio: v.tipo_cambio,
        totalOperacion: v.total_operacion,
        montoPagado: v.monto_pagado,
        estadoCobro: v.estado_cobro,
        estadoSunat: v.estado_sunat,
        tipoComprobante: v.tipo_comprobante,
        serieCorrelativoSunat: v.serie_correlativo_sunat,
        fechaEmisionSunat: v.fecha_emision_sunat,
        pdfComprobanteUrl: v.pdf_comprobante_url ?? null,
        createdAt: v.created_at,
      }))
    );

    const allDetails = dataset.ventas.flatMap((v) =>
      v.detalles.map((d) => ({
        ventaId: v.id,
        productoId: d.producto_id,
        sku: d.sku,
        nombre: d.nombre,
        cantidad: d.cantidad,
        precioUnitarioUsd: d.precio_unitario_usd,
        precioUnitarioPen: d.precio_unitario_pen,
        subtotalPen: d.subtotal_pen,
      }))
    );
    if (allDetails.length > 0) {
      await tx.insert(operacionesDetalle).values(allDetails);
    }
  }

  if (dataset.blog_posts.length > 0) {
    await tx.insert(blogPosts).values(
      dataset.blog_posts.map((b) => ({
        id: b.id,
        slug: b.slug,
        titulo: b.titulo,
        categoria: b.categoria,
        resumen: b.resumen,
        contenido: b.contenido ?? [],
        imagenUrl: b.imagen_url ?? null,
        productosRelacionados: b.productos_relacionados ?? [],
        tiempoLectura: b.tiempo_lectura,
        autor: b.autor,
        fechaPublicacion: b.fecha_publicacion,
        publicado: b.publicado,
        destacado: Boolean(b.destacado),
      }))
    );
  }

  await syncSerialSequences(tx);
}

async function ensureTablesExist(tx: DbOrTx): Promise<void> {
  const checkRes = await tx.execute(sql`
    SELECT count(*)::int AS cnt
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN (
        'users',
        'authorized_admins',
        'configuracion_global',
        'contenido_web',
        'productos',
        'movimientos_inventario',
        'operaciones_venta',
        'operaciones_detalle',
        'blog_posts'
      )
  `);
  const firstRow = (checkRes as unknown as { rows?: Array<{ cnt?: number }> }).rows?.[0];
  if ((firstRow?.cnt ?? 0) >= 9) {
    return;
  }

  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS authorized_admins (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      added_by TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS configuracion_global (
      id INTEGER PRIMARY KEY,
      tipo_cambio_usd_pen DOUBLE PRECISION NOT NULL,
      whatsapp_ventas TEXT NOT NULL,
      margen_minimo_pct DOUBLE PRECISION NOT NULL,
      mensaje_base_wa TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS contenido_web (
      id INTEGER PRIMARY KEY,
      hero_etiqueta TEXT NOT NULL,
      hero_titulo TEXT NOT NULL,
      hero_subtitulo TEXT NOT NULL,
      hero_imagen_url TEXT NOT NULL,
      razon_social TEXT NOT NULL,
      ruc TEXT NOT NULL,
      garantia_texto TEXT NOT NULL,
      bancos_texto TEXT NOT NULL,
      direccion_almacen TEXT NOT NULL,
      facebook_url TEXT
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS productos (
      id SERIAL PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      slug TEXT NOT NULL,
      categoria TEXT NOT NULL,
      marca TEXT NOT NULL,
      potencia_hp DOUBLE PRECISION,
      voltaje TEXT NOT NULL,
      caudal_max DOUBLE PRECISION,
      altura_max DOUBLE PRECISION,
      succion_descarga TEXT,
      amperaje TEXT,
      tipo_impulsor TEXT,
      aplicaciones JSONB NOT NULL,
      precio_usd DOUBLE PRECISION NOT NULL,
      costo_usd DOUBLE PRECISION NOT NULL,
      stock_actual INTEGER NOT NULL DEFAULT 0,
      stock_minimo INTEGER NOT NULL DEFAULT 2,
      estado_stock TEXT NOT NULL DEFAULT 'DISPONIBLE',
      descripcion TEXT NOT NULL DEFAULT '',
      ficha_pdf_url TEXT NOT NULL,
      imagen_url TEXT,
      video_url TEXT,
      es_kit BOOLEAN NOT NULL DEFAULT FALSE,
      incluye_kit JSONB NOT NULL,
      accesorios_recomendados JSONB NOT NULL,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TEXT NOT NULL
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS movimientos_inventario (
      id SERIAL PRIMARY KEY,
      producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
      sku TEXT NOT NULL,
      producto_nombre TEXT NOT NULL,
      tipo_movimiento TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      stock_resultante INTEGER NOT NULL,
      costo_unitario_usd DOUBLE PRECISION,
      tipo_cambio DOUBLE PRECISION,
      documento_referencia TEXT NOT NULL,
      observaciones TEXT NOT NULL DEFAULT '',
      usuario TEXT NOT NULL,
      fecha_movimiento TEXT NOT NULL
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS operaciones_venta (
      id SERIAL PRIMARY KEY,
      codigo_operacion TEXT NOT NULL UNIQUE,
      cliente_nombre_razon TEXT NOT NULL,
      cliente_tipo_doc TEXT NOT NULL,
      cliente_num_doc TEXT NOT NULL,
      cliente_telefono TEXT NOT NULL DEFAULT '',
      direccion_envio TEXT NOT NULL DEFAULT '',
      condicion_pago TEXT NOT NULL,
      dias_credito INTEGER,
      fecha_vencimiento TEXT,
      numero_operacion_banco TEXT,
      moneda TEXT NOT NULL DEFAULT 'PEN',
      tipo_cambio DOUBLE PRECISION NOT NULL,
      total_operacion DOUBLE PRECISION NOT NULL,
      monto_pagado DOUBLE PRECISION NOT NULL DEFAULT 0,
      estado_cobro TEXT NOT NULL,
      estado_sunat TEXT NOT NULL,
      tipo_comprobante TEXT NOT NULL,
      serie_correlativo_sunat TEXT,
      fecha_emision_sunat TEXT,
      pdf_comprobante_url TEXT,
      created_at TEXT NOT NULL
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS operaciones_detalle (
      id SERIAL PRIMARY KEY,
      venta_id INTEGER NOT NULL REFERENCES operaciones_venta(id) ON DELETE CASCADE,
      producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
      sku TEXT NOT NULL,
      nombre TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      precio_unitario_usd DOUBLE PRECISION NOT NULL,
      precio_unitario_pen DOUBLE PRECISION NOT NULL,
      subtotal_pen DOUBLE PRECISION NOT NULL
    )
  `);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS blog_posts (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      titulo TEXT NOT NULL,
      categoria TEXT NOT NULL,
      resumen TEXT NOT NULL,
      contenido JSONB NOT NULL,
      imagen_url TEXT,
      productos_relacionados JSONB NOT NULL,
      tiempo_lectura TEXT NOT NULL,
      autor TEXT NOT NULL,
      fecha_publicacion TEXT NOT NULL,
      publicado BOOLEAN NOT NULL DEFAULT TRUE,
      destacado BOOLEAN NOT NULL DEFAULT FALSE
    )
  `);
}

let seedDone = false;
let seedInFlight: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedDone) return;
  if (seedInFlight) {
    await seedInFlight;
    return;
  }

  seedInFlight = (async () => {
    try {
      await db.transaction(async (tx) => {
        await ensureTablesExist(tx);
        const existing = await tx
          .select({ id: configuracionGlobal.id })
          .from(configuracionGlobal)
          .limit(1);

        if (existing.length > 0) {
          const webRows = await tx.select().from(contenidoWeb).where(eq(contenidoWeb.id, 1));
          if (
            webRows[0] &&
            webRows[0].heroImagenUrl === '/src/assets/images/hero_bombas_sergel_1797275634297.jpg'
          ) {
            await tx
              .update(contenidoWeb)
              .set({ heroImagenUrl: INITIAL_DB.contenido_web.hero_imagen_url })
              .where(eq(contenidoWeb.id, 1));
          }
          return;
        }

        const source = loadSeedSourceFromDiskOrDefaults();
        await insertErpDataset(tx, source);
      });
      seedDone = true;
    } catch (error) {
      console.error('Database lazy initialization failed:', error);
      throw new Error('Error al inicializar la base de datos.', { cause: error });
    } finally {
      seedInFlight = null;
    }
  })();

  await seedInFlight;
}

function getEnvAuthorizedEmails(): string[] {
  const raw = process.env.ADMIN_EMAIL?.trim() ?? '';
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function ensureAdminAuthorization(uid: string, rawEmail: string): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return false;

  try {
    return await db.transaction(async (tx) => {
      const envAllowlist = getEnvAuthorizedEmails();
      const envMatch = envAllowlist.includes(email);

      const allowRows = await tx
        .select()
        .from(authorizedAdmins)
        .where(eq(authorizedAdmins.email, email))
        .limit(1);

      const userRows = await tx
        .select()
        .from(users)
        .where(eq(users.uid, uid))
        .limit(1);

      let isAllowed = envMatch || allowRows.length > 0 || userRows[0]?.role === 'admin';

      if (!isAllowed) {
        const totalAdmins = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(eq(users.role, 'admin'));
        const totalAllowlist = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(authorizedAdmins);

        const noAdminsYet =
          (totalAdmins[0]?.count ?? 0) === 0 &&
          (totalAllowlist[0]?.count ?? 0) === 0 &&
          envAllowlist.length === 0;

        if (noAdminsYet) {
          isAllowed = true;
        }
      }

      if (!isAllowed) {
        return false;
      }

      await tx
        .insert(users)
        .values({ uid, email, role: 'admin' })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, role: 'admin' },
        });

      await tx
        .insert(authorizedAdmins)
        .values({ email, addedBy: envMatch ? 'env' : 'sistema' })
        .onConflictDoNothing({ target: authorizedAdmins.email });

      return true;
    });
  } catch (error) {
    console.error('Database admin authorization check failed:', error);
    throw new Error('Error al verificar autorización en base de datos.', { cause: error });
  }
}

export async function getPublicCatalogoSnapshot(): Promise<CatalogoSnapshot> {
  try {
    await ensureSeeded();
    const [cfgRows, webRows, prodRows, blogRows] = await Promise.all([
      db.select().from(configuracionGlobal).where(eq(configuracionGlobal.id, 1)),
      db.select().from(contenidoWeb).where(eq(contenidoWeb.id, 1)),
      db
        .select()
        .from(productos)
        .where(eq(productos.activo, true))
        .orderBy(desc(productos.id)),
      db
        .select()
        .from(blogPosts)
        .where(eq(blogPosts.publicado, true))
        .orderBy(desc(blogPosts.id)),
    ]);

    return {
      generated_at: new Date().toISOString(),
      configuracion: cfgRows[0] ? mapConfigRow(cfgRows[0]) : INITIAL_DB.configuracion,
      contenido_web: webRows[0] ? mapContenidoRow(webRows[0]) : INITIAL_DB.contenido_web,
      productos: prodRows.map(mapProductoRow),
      blog_posts: blogRows.map(mapBlogRow),
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to load public catalog snapshot:', error);
    throw new Error('No se pudo cargar el catálogo desde la base de datos.', { cause: error });
  }
}

export async function getFullErpDatabase(currentAdminEmail?: string): Promise<ErpDatabase> {
  try {
    await ensureSeeded();
    const [cfgRows, webRows, prodRows, movRows, ventaRows, detalleRows, blogRows, adminRows] =
      await Promise.all([
        db.select().from(configuracionGlobal).where(eq(configuracionGlobal.id, 1)),
        db.select().from(contenidoWeb).where(eq(contenidoWeb.id, 1)),
        db.select().from(productos).orderBy(desc(productos.id)),
        db.select().from(movimientosInventario).orderBy(desc(movimientosInventario.id)),
        db.select().from(operacionesVenta).orderBy(desc(operacionesVenta.id)),
        db.select().from(operacionesDetalle),
        db.select().from(blogPosts).orderBy(desc(blogPosts.id)),
        db.select().from(authorizedAdmins).orderBy(authorizedAdmins.id),
      ]);

    const detallesByVenta = new Map<number, OperacionDetalle[]>();
    for (const d of detalleRows) {
      const list = detallesByVenta.get(d.ventaId) ?? [];
      list.push(mapDetalleRow(d));
      detallesByVenta.set(d.ventaId, list);
    }

    const mappedAdmins: AuthorizedAdmin[] = adminRows.map((a) => ({
      id: a.id,
      email: a.email,
      added_by: a.addedBy,
      created_at: a.createdAt.toISOString(),
    }));

    return {
      configuracion: cfgRows[0] ? mapConfigRow(cfgRows[0]) : INITIAL_DB.configuracion,
      contenido_web: webRows[0] ? mapContenidoRow(webRows[0]) : INITIAL_DB.contenido_web,
      productos: prodRows.map(mapProductoRow),
      movimientos: movRows.map(mapMovimientoRow),
      ventas: ventaRows.map((v) => mapVentaRow(v, detallesByVenta.get(v.id) ?? [])),
      blog_posts: blogRows.map(mapBlogRow),
      authorized_admins: mappedAdmins,
      current_admin_email: currentAdminEmail,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to load ERP bootstrap database:', error);
    throw new Error('No se pudo cargar el panel ERP desde la base de datos.', { cause: error });
  }
}

export async function updateConfiguracionDb(body: Partial<ConfiguracionGlobal>): Promise<{
  configuracion: ConfiguracionGlobal;
  snapshot: CatalogoSnapshot;
}> {
  const tc = Number(body.tipo_cambio_usd_pen);
  if (!Number.isFinite(tc) || tc <= 0 || tc > 20) {
    throw new HttpError(400, 'Tipo de cambio inválido.');
  }
  try {
    await ensureSeeded();
    const updatedCfg = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(configuracionGlobal)
        .where(eq(configuracionGlobal.id, 1))
        .for('update');
      const current = existingRows[0];
      if (!current) {
        throw new HttpError(404, 'Configuración global no encontrada.');
      }

      const [saved] = await tx
        .update(configuracionGlobal)
        .set({
          tipoCambioUsdPen: Math.round(tc * 1000) / 1000,
          whatsappVentas:
            typeof body.whatsapp_ventas === 'string' && body.whatsapp_ventas.trim()
              ? body.whatsapp_ventas.replace(/\D/g, '').slice(0, 15)
              : current.whatsappVentas,
          margenMinimoPct:
            typeof body.margen_minimo_pct === 'number' && body.margen_minimo_pct >= 0
              ? body.margen_minimo_pct
              : current.margenMinimoPct,
          mensajeBaseWa:
            typeof body.mensaje_base_wa === 'string'
              ? body.mensaje_base_wa
              : current.mensajeBaseWa,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(configuracionGlobal.id, 1))
        .returning();

      return mapConfigRow(saved);
    });

    const snapshot = await getPublicCatalogoSnapshot();
    return { configuracion: updatedCfg, snapshot };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to update configuracion:', error);
    throw new Error('No se pudo guardar la configuración global.', { cause: error });
  }
}

export async function createProductoDb(
  payload: Partial<Producto>,
  adminEmail: string
): Promise<Producto> {
  if (!payload.sku?.trim() || !payload.nombre?.trim()) {
    throw new HttpError(400, 'SKU y nombre son obligatorios.');
  }
  const cleanSku = payload.sku.trim().toUpperCase();
  const cleanNombre = payload.nombre.trim().slice(0, 200);

  const precioUsd = parseNonNegativeFinite(payload.precio_usd ?? 0);
  const costoUsd = parseNonNegativeFinite(payload.costo_usd ?? 0);
  const stockMinimo = parseNonNegativeFinite(payload.stock_minimo ?? 2);
  const stockInicialParsed = parseNonNegativeFinite(payload.stock_actual ?? 0);
  if (precioUsd === null || costoUsd === null || stockMinimo === null || stockInicialParsed === null) {
    throw new HttpError(400, 'Precio, costo y stock deben ser números válidos mayores o iguales a 0.');
  }

  const potenciaHp = parseOptionalNullableNonNegative(payload.potencia_hp);
  const caudalMax = parseOptionalNullableNonNegative(payload.caudal_max);
  const alturaMax = parseOptionalNullableNonNegative(payload.altura_max);
  if (
    (payload.potencia_hp !== undefined &&
      payload.potencia_hp !== null &&
      String(payload.potencia_hp) !== '' &&
      potenciaHp === null) ||
    (payload.caudal_max !== undefined &&
      payload.caudal_max !== null &&
      String(payload.caudal_max) !== '' &&
      caudalMax === null) ||
    (payload.altura_max !== undefined &&
      payload.altura_max !== null &&
      String(payload.altura_max) !== '' &&
      alturaMax === null)
  ) {
    throw new HttpError(400, 'Potencia, caudal y altura deben ser valores numéricos positivos.');
  }

  try {
    await ensureSeeded();
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: productos.id })
        .from(productos)
        .where(eq(productos.sku, cleanSku))
        .limit(1);
      if (existing.length > 0) {
        throw new HttpError(409, `Ya existe un equipo con SKU ${cleanSku}.`);
      }

      const cfgRows = await tx
        .select({ tc: configuracionGlobal.tipoCambioUsdPen })
        .from(configuracionGlobal)
        .where(eq(configuracionGlobal.id, 1));
      const tc = cfgRows[0]?.tc ?? 3.785;

      const stockActual = Math.floor(stockInicialParsed);
      const estadoStock: EstadoStock =
        payload.estado_stock === 'A_PEDIDO'
          ? 'A_PEDIDO'
          : stockActual > 0
            ? 'DISPONIBLE'
            : 'AGOTADO';

      const [inserted] = await tx
        .insert(productos)
        .values({
          sku: cleanSku,
          nombre: cleanNombre,
          slug: cleanSku.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          categoria: payload.categoria ?? 'Centrífugas',
          marca: payload.marca ?? 'Pedrollo',
          potenciaHp,
          voltaje: payload.voltaje ?? 'Monofásico 220V',
          caudalMax,
          alturaMax,
          succionDescarga:
            typeof payload.succion_descarga === 'string'
              ? payload.succion_descarga.trim() || '1" x 1"'
              : '1" x 1"',
          amperaje:
            typeof payload.amperaje === 'string' ? payload.amperaje.trim() || 'N/D' : 'N/D',
          tipoImpulsor:
            typeof payload.tipo_impulsor === 'string'
              ? payload.tipo_impulsor.trim() || 'Bronce / Acero Inox'
              : 'Bronce / Acero Inox',
          aplicaciones:
            Array.isArray(payload.aplicaciones) && payload.aplicaciones.length
              ? payload.aplicaciones
              : ['domestico'],
          precioUsd: round2(precioUsd),
          costoUsd: round2(costoUsd),
          stockActual,
          stockMinimo: Math.floor(stockMinimo),
          estadoStock,
          descripcion: typeof payload.descripcion === 'string' ? payload.descripcion.trim() : '',
          fichaPdfUrl: `#ficha-${cleanSku}`,
          imagenUrl: sanitizeSafeMediaUrl(payload.imagen_url) ?? null,
          videoUrl: sanitizeSafeMediaUrl(payload.video_url) ?? null,
          esKit: Boolean(payload.es_kit),
          incluyeKit: Array.isArray(payload.incluye_kit)
            ? payload.incluye_kit.map((s) => String(s).trim()).filter(Boolean)
            : [],
          accesoriosRecomendados: Array.isArray(payload.accesorios_recomendados)
            ? payload.accesorios_recomendados.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
            : [],
          activo: payload.activo ?? true,
          createdAt: new Date().toISOString(),
        })
        .returning();

      if (stockActual > 0) {
        await tx.insert(movimientosInventario).values({
          productoId: inserted.id,
          sku: inserted.sku,
          productoNombre: inserted.nombre,
          tipoMovimiento: 'INGRESO',
          cantidad: stockActual,
          stockResultante: stockActual,
          costoUnitarioUsd: inserted.costoUsd,
          tipoCambio: tc,
          documentoReferencia: 'ALTA-INICIAL',
          observaciones: 'Stock inicial al crear SKU en catálogo',
          usuario: adminEmail,
          fechaMovimiento: new Date().toISOString(),
        });
      }

      return mapProductoRow(inserted);
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to create producto:', error);
    throw new Error('No se pudo registrar el producto.', { cause: error });
  }
}

export async function updateProductoDb(
  id: number,
  body: Partial<Producto>
): Promise<Producto> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'ID de producto inválido.');
  }
  try {
    await ensureSeeded();
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(productos)
        .where(eq(productos.id, id))
        .for('update');
      const current = rows[0];
      if (!current) {
        throw new HttpError(404, 'Producto no encontrado.');
      }

      const nextSku =
        typeof body.sku === 'string' && body.sku.trim()
          ? body.sku.trim().toUpperCase()
          : current.sku;

      if (nextSku !== current.sku) {
        const duplicate = await tx
          .select({ id: productos.id })
          .from(productos)
          .where(eq(productos.sku, nextSku))
          .limit(1);
        if (duplicate.length > 0 && duplicate[0].id !== current.id) {
          throw new HttpError(409, `Ya existe otro equipo con el SKU ${nextSku}.`);
        }
      }

      let nextPrecio = current.precioUsd;
      if (body.precio_usd !== undefined) {
        const parsed = parseNonNegativeFinite(body.precio_usd);
        if (parsed === null) throw new HttpError(400, 'Precio USD inválido.');
        nextPrecio = round2(parsed);
      }

      let nextCosto = current.costoUsd;
      if (body.costo_usd !== undefined) {
        const parsed = parseNonNegativeFinite(body.costo_usd);
        if (parsed === null) throw new HttpError(400, 'Costo USD inválido.');
        nextCosto = round2(parsed);
      }

      let nextStockMin = current.stockMinimo;
      if (body.stock_minimo !== undefined) {
        const parsed = parseNonNegativeFinite(body.stock_minimo);
        if (parsed === null) throw new HttpError(400, 'Stock mínimo inválido.');
        nextStockMin = Math.floor(parsed);
      }

      const nextEstadoStock =
        body.estado_stock !== undefined
          ? body.estado_stock === 'A_PEDIDO'
            ? 'A_PEDIDO'
            : current.stockActual > 0
              ? 'DISPONIBLE'
              : 'AGOTADO'
          : current.estadoStock;

      const [updated] = await tx
        .update(productos)
        .set({
          sku: nextSku,
          nombre:
            typeof body.nombre === 'string' && body.nombre.trim()
              ? body.nombre.trim().slice(0, 200)
              : current.nombre,
          categoria: body.categoria ?? current.categoria,
          marca: body.marca ?? current.marca,
          potenciaHp:
            body.potencia_hp !== undefined
              ? parseOptionalNullableNonNegative(body.potencia_hp)
              : current.potenciaHp,
          voltaje: body.voltaje ?? current.voltaje,
          caudalMax:
            body.caudal_max !== undefined
              ? parseOptionalNullableNonNegative(body.caudal_max)
              : current.caudalMax,
          alturaMax:
            body.altura_max !== undefined
              ? parseOptionalNullableNonNegative(body.altura_max)
              : current.alturaMax,
          succionDescarga:
            typeof body.succion_descarga === 'string'
              ? body.succion_descarga.trim()
              : current.succionDescarga,
          amperaje: typeof body.amperaje === 'string' ? body.amperaje.trim() : current.amperaje,
          tipoImpulsor:
            typeof body.tipo_impulsor === 'string'
              ? body.tipo_impulsor.trim()
              : current.tipoImpulsor,
          aplicaciones:
            Array.isArray(body.aplicaciones) && body.aplicaciones.length
              ? body.aplicaciones
              : current.aplicaciones,
          precioUsd: nextPrecio,
          costoUsd: nextCosto,
          stockMinimo: nextStockMin,
          estadoStock: nextEstadoStock,
          descripcion:
            typeof body.descripcion === 'string' ? body.descripcion.trim() : current.descripcion,
          imagenUrl:
            body.imagen_url !== undefined
              ? sanitizeSafeMediaUrl(body.imagen_url) ?? null
              : current.imagenUrl,
          videoUrl:
            body.video_url !== undefined
              ? sanitizeSafeMediaUrl(body.video_url) ?? null
              : current.videoUrl,
          esKit: body.es_kit !== undefined ? Boolean(body.es_kit) : current.esKit,
          incluyeKit: Array.isArray(body.incluye_kit)
            ? body.incluye_kit.map((s) => String(s).trim()).filter(Boolean)
            : current.incluyeKit,
          accesoriosRecomendados: Array.isArray(body.accesorios_recomendados)
            ? body.accesorios_recomendados.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
            : current.accesoriosRecomendados,
          activo: body.activo !== undefined ? Boolean(body.activo) : current.activo,
        })
        .where(eq(productos.id, id))
        .returning();

      return mapProductoRow(updated);
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to update producto:', error);
    throw new Error('No se pudo actualizar el producto.', { cause: error });
  }
}

export async function registrarMovimientoDb(
  payload: {
    producto_id: number;
    tipo_movimiento: TipoMovimiento;
    cantidad: number;
    costo_unitario_usd?: number | null;
    documento_referencia?: string;
    observaciones?: string;
  },
  adminEmail: string
): Promise<{ movimiento: MovimientoInventario; producto: Producto }> {
  const prodId = Number(payload.producto_id);
  if (!Number.isInteger(prodId) || prodId <= 0) {
    throw new HttpError(400, 'Cantidad o producto inválido para movimiento de inventario.');
  }

  try {
    await ensureSeeded();
    return await db.transaction(async (tx) => {
      const prodRows = await tx
        .select()
        .from(productos)
        .where(eq(productos.id, prodId))
        .for('update');
      const prod = prodRows[0];
      if (!prod) {
        throw new HttpError(404, 'Producto no encontrado.');
      }

      const cfgRows = await tx
        .select({ tc: configuracionGlobal.tipoCambioUsdPen })
        .from(configuracionGlobal)
        .where(eq(configuracionGlobal.id, 1));
      const tc = cfgRows[0]?.tc ?? 3.785;

      const { nuevoStock, nextEstado, qty } = applyStockMovement({
        sku: prod.sku,
        stockActual: prod.stockActual,
        estadoStock: prod.estadoStock as EstadoStock,
        tipoMovimiento: payload.tipo_movimiento,
        cantidad: payload.cantidad,
      });

      const [updatedProd] = await tx
        .update(productos)
        .set({ stockActual: nuevoStock, estadoStock: nextEstado })
        .where(eq(productos.id, prod.id))
        .returning();

      const costoUnit =
        payload.costo_unitario_usd !== undefined && payload.costo_unitario_usd !== null
          ? round2(Number(payload.costo_unitario_usd))
          : prod.costoUsd;

      const [movInserted] = await tx
        .insert(movimientosInventario)
        .values({
          productoId: prod.id,
          sku: prod.sku,
          productoNombre: prod.nombre,
          tipoMovimiento: payload.tipo_movimiento,
          cantidad: qty,
          stockResultante: nuevoStock,
          costoUnitarioUsd: Number.isFinite(costoUnit) ? costoUnit : prod.costoUsd,
          tipoCambio: tc,
          documentoReferencia: (payload.documento_referencia ?? 'MOV-INTERNO').trim(),
          observaciones: (payload.observaciones ?? '').trim(),
          usuario: adminEmail,
          fechaMovimiento: new Date().toISOString(),
        })
        .returning();

      return {
        movimiento: mapMovimientoRow(movInserted),
        producto: mapProductoRow(updatedProd),
      };
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to record inventory movement:', error);
    throw new Error('No se pudo registrar el movimiento de Kardex.', { cause: error });
  }
}

export async function registrarVentaDb(
  body: {
    cliente_nombre_razon: string;
    cliente_tipo_doc: TipoDocCliente;
    cliente_num_doc: string;
    cliente_telefono?: string;
    direccion_envio?: string;
    condicion_pago: 'CONTADO' | 'CREDITO';
    dias_credito?: number;
    numero_operacion_banco?: string;
    tipo_comprobante: TipoComprobante;
    items: { producto_id: number; cantidad: number }[];
  },
  adminEmail: string
): Promise<{ venta: OperacionVenta; db: ErpDatabase }> {
  if (
    !body.cliente_nombre_razon?.trim() ||
    !body.cliente_num_doc?.trim() ||
    !Array.isArray(body.items) ||
    !body.items.length
  ) {
    throw new HttpError(400, 'Complete los datos del cliente y al menos un producto.');
  }
  if (body.condicion_pago !== 'CONTADO' && body.condicion_pago !== 'CREDITO') {
    throw new HttpError(400, 'Condición de pago inválida.');
  }
  if (body.tipo_comprobante !== 'BOLETA' && body.tipo_comprobante !== 'FACTURA') {
    throw new HttpError(400, 'Tipo de comprobante inválido.');
  }

  const { requestedByProduct, normalizedItems, sortedProdIds } = aggregateSaleItems(body.items);

  try {
    await ensureSeeded();
    const createdVenta = await db.transaction(async (tx) => {
      const cfgRows = await tx
        .select({ tc: configuracionGlobal.tipoCambioUsdPen })
        .from(configuracionGlobal)
        .where(eq(configuracionGlobal.id, 1));
      const tc = cfgRows[0]?.tc ?? 3.785;

      const lockedProds = await tx
        .select()
        .from(productos)
        .where(inArray(productos.id, sortedProdIds))
        .orderBy(productos.id)
        .for('update');

      const prodMap = new Map(lockedProds.map((p) => [p.id, p]));
      validateStockAvailability(requestedByProduct, prodMap);

      const {
        lineDetails,
        totalPen,
        montoPagado,
        estadoCobro,
        diasCredito,
        fechaVencimiento,
      } = computeSaleFinancials({
        normalizedItems,
        productMap: prodMap,
        tipoCambio: tc,
        condicionPago: body.condicion_pago,
        diasCredito: body.dias_credito,
      });

      const isContado = body.condicion_pago === 'CONTADO';
      const tempCode = `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const [insertedVenta] = await tx
        .insert(operacionesVenta)
        .values({
          codigoOperacion: tempCode,
          clienteNombreRazon: body.cliente_nombre_razon.trim().toUpperCase(),
          clienteTipoDoc: body.cliente_tipo_doc,
          clienteNumDoc: body.cliente_num_doc.trim(),
          clienteTelefono: (body.cliente_telefono ?? '').trim(),
          direccionEnvio: (body.direccion_envio ?? 'Lima Metropolitana').trim(),
          condicionPago: body.condicion_pago,
          diasCredito,
          fechaVencimiento,
          numeroOperacionBanco: isContado
            ? (body.numero_operacion_banco ?? '').trim() || null
            : null,
          moneda: 'PEN',
          tipoCambio: tc,
          totalOperacion: totalPen,
          montoPagado,
          estadoCobro,
          estadoSunat: 'PENDIENTE',
          tipoComprobante: body.tipo_comprobante,
          serieCorrelativoSunat: null,
          fechaEmisionSunat: null,
          pdfComprobanteUrl: null,
          createdAt: new Date().toISOString(),
        })
        .returning();

      const codigo = `VTA-2026-${String(insertedVenta.id + 10).padStart(4, '0')}`;
      const [finalVenta] = await tx
        .update(operacionesVenta)
        .set({ codigoOperacion: codigo })
        .where(eq(operacionesVenta.id, insertedVenta.id))
        .returning();

      const insertedDetalles = await tx
        .insert(operacionesDetalle)
        .values(
          lineDetails.map((d) => ({
            ventaId: finalVenta.id,
            productoId: d.producto_id,
            sku: d.sku,
            nombre: d.nombre,
            cantidad: d.cantidad,
            precioUnitarioUsd: d.precio_unitario_usd,
            precioUnitarioPen: d.precio_unitario_pen,
            subtotalPen: d.subtotal_pen,
          }))
        )
        .returning();

      for (const det of lineDetails) {
        const prod = prodMap.get(det.producto_id)!;
        const nuevoStock = prod.stockActual - det.cantidad;
        prod.stockActual = nuevoStock;
        const nextEstado =
          nuevoStock === 0 && prod.estadoStock !== 'A_PEDIDO' ? 'AGOTADO' : prod.estadoStock;
        prod.estadoStock = nextEstado;

        await tx
          .update(productos)
          .set({ stockActual: nuevoStock, estadoStock: nextEstado })
          .where(eq(productos.id, prod.id));

        await tx.insert(movimientosInventario).values({
          productoId: prod.id,
          sku: prod.sku,
          productoNombre: prod.nombre,
          tipoMovimiento: 'SALIDA',
          cantidad: det.cantidad,
          stockResultante: nuevoStock,
          costoUnitarioUsd: prod.costoUsd,
          tipoCambio: tc,
          documentoReferencia: codigo,
          observaciones: `Venta ${body.condicion_pago} a ${body.cliente_nombre_razon.trim()}`,
          usuario: adminEmail,
          fechaMovimiento: new Date().toISOString(),
        });
      }

      return mapVentaRow(finalVenta, insertedDetalles.map(mapDetalleRow));
    });

    const fullDb = await getFullErpDatabase(adminEmail);
    return { venta: createdVenta, db: fullDb };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to record sale:', error);
    throw new Error('No se pudo registrar la operación de venta.', { cause: error });
  }
}

export async function actualizarVentaDb(
  id: number,
  body: {
    abono_monto?: number;
    numero_operacion_banco?: string;
    estado_sunat?: OperacionVenta['estado_sunat'];
    tipo_comprobante?: OperacionVenta['tipo_comprobante'];
    serie_correlativo_sunat?: string | null;
    fecha_emision_sunat?: string | null;
    pdf_comprobante_url?: string | null;
  },
  adminEmail: string
): Promise<OperacionVenta> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'ID de venta inválido.');
  }

  try {
    await ensureSeeded();
    return await db.transaction(async (tx) => {
      const ventaRows = await tx
        .select()
        .from(operacionesVenta)
        .where(eq(operacionesVenta.id, id))
        .for('update');
      const venta = ventaRows[0];
      if (!venta) {
        throw new HttpError(404, 'Operación de venta no encontrada.');
      }

      const wasAnulado = venta.estadoSunat === 'ANULADO';
      const nextAnulado = body.estado_sunat === 'ANULADO';

      const { nextPagado, nextEstadoCobro } = computeAbonoState({
        totalOperacion: venta.totalOperacion,
        montoPagadoActual: venta.montoPagado,
        estadoCobroActual: venta.estadoCobro as EstadoCobro,
        estadoSunatActual: venta.estadoSunat as EstadoSunat,
        nextEstadoSunat: body.estado_sunat,
        abonoMonto: body.abono_monto,
      });

      if (
        body.estado_sunat !== undefined &&
        !['NO_EMITIDO', 'PENDIENTE', 'EMITIDO', 'ANULADO'].includes(body.estado_sunat)
      ) {
        throw new HttpError(400, 'Estado SUNAT inválido.');
      }

      const detalles = await tx
        .select()
        .from(operacionesDetalle)
        .where(eq(operacionesDetalle.ventaId, venta.id));

      if (!wasAnulado && nextAnulado && detalles.length > 0) {
        const cfgRows = await tx
          .select({ tc: configuracionGlobal.tipoCambioUsdPen })
          .from(configuracionGlobal)
          .where(eq(configuracionGlobal.id, 1));
        const tc = cfgRows[0]?.tc ?? 3.785;

        const prodIds = Array.from(new Set(detalles.map((d) => d.productoId))).sort(
          (a, b) => a - b
        );
        const lockedProds = await tx
          .select()
          .from(productos)
          .where(inArray(productos.id, prodIds))
          .orderBy(productos.id)
          .for('update');
        const prodMap = new Map(lockedProds.map((p) => [p.id, p]));

        for (const det of detalles) {
          const prod = prodMap.get(det.productoId);
          if (!prod) continue;
          const nuevoStock = prod.stockActual + det.cantidad;
          prod.stockActual = nuevoStock;
          const nextEstado =
            nuevoStock > 0 && prod.estadoStock !== 'A_PEDIDO' ? 'DISPONIBLE' : prod.estadoStock;
          prod.estadoStock = nextEstado;

          await tx
            .update(productos)
            .set({ stockActual: nuevoStock, estadoStock: nextEstado })
            .where(eq(productos.id, prod.id));

          await tx.insert(movimientosInventario).values({
            productoId: prod.id,
            sku: prod.sku,
            productoNombre: prod.nombre,
            tipoMovimiento: 'INGRESO',
            cantidad: det.cantidad,
            stockResultante: nuevoStock,
            costoUnitarioUsd: prod.costoUsd,
            tipoCambio: tc,
            documentoReferencia: `ANUL-${venta.codigoOperacion}`,
            observaciones: `Reingreso automático por anulación SUNAT de ${venta.codigoOperacion}`,
            usuario: adminEmail,
            fechaMovimiento: new Date().toISOString(),
          });
        }
      }

      const [updatedVenta] = await tx
        .update(operacionesVenta)
        .set({
          montoPagado: nextPagado,
          estadoCobro: nextEstadoCobro,
          numeroOperacionBanco:
            typeof body.numero_operacion_banco === 'string'
              ? body.numero_operacion_banco.trim().slice(0, 60) || null
              : venta.numeroOperacionBanco,
          estadoSunat: body.estado_sunat ?? venta.estadoSunat,
          tipoComprobante:
            body.tipo_comprobante === 'BOLETA' || body.tipo_comprobante === 'FACTURA'
              ? body.tipo_comprobante
              : venta.tipoComprobante,
          serieCorrelativoSunat:
            body.serie_correlativo_sunat !== undefined
              ? typeof body.serie_correlativo_sunat === 'string' &&
                body.serie_correlativo_sunat.trim()
                ? body.serie_correlativo_sunat.trim().slice(0, 40)
                : null
              : venta.serieCorrelativoSunat,
          fechaEmisionSunat:
            body.fecha_emision_sunat !== undefined
              ? typeof body.fecha_emision_sunat === 'string' && body.fecha_emision_sunat.trim()
                ? body.fecha_emision_sunat.trim().slice(0, 20)
                : null
              : venta.fechaEmisionSunat,
          pdfComprobanteUrl:
            body.pdf_comprobante_url !== undefined
              ? sanitizeSafeMediaUrl(body.pdf_comprobante_url) ?? null
              : venta.pdfComprobanteUrl,
        })
        .where(eq(operacionesVenta.id, id))
        .returning();

      return mapVentaRow(updatedVenta, detalles.map(mapDetalleRow));
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to update venta:', error);
    throw new Error('No se pudo actualizar la operación de venta.', { cause: error });
  }
}

export async function createBlogPostDb(body: {
  titulo?: string;
  categoria?: string;
  resumen?: string;
  contenido?: string;
  imagen_url?: string;
  productos_relacionados?: string[];
  tiempo_lectura?: string;
  autor?: string;
  destacado?: boolean;
}): Promise<BlogPost> {
  if (!body.titulo?.trim() || !body.resumen?.trim() || !body.contenido?.trim()) {
    throw new HttpError(400, 'Título, resumen y contenido son obligatorios.');
  }

  try {
    await ensureSeeded();
    const validProds = await db.select({ sku: productos.sku }).from(productos);
    const validSkuSet = new Set(validProds.map((p) => p.sku));
    const relatedSkus = Array.isArray(body.productos_relacionados)
      ? body.productos_relacionados
          .map((s) => String(s).trim().toUpperCase())
          .filter((s) => validSkuSet.has(s))
      : [];

    const baseSlug =
      body.titulo
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `articulo-${Date.now()}`;

    const existingSlug = await db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(eq(blogPosts.slug, baseSlug))
      .limit(1);
    const uniqueSlug = existingSlug.length > 0 ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const [inserted] = await db
      .insert(blogPosts)
      .values({
        slug: uniqueSlug,
        titulo: body.titulo.trim(),
        categoria: body.categoria?.trim() || 'Guía Técnica',
        resumen: body.resumen.trim(),
        contenido: body.contenido
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean),
        imagenUrl: sanitizeSafeMediaUrl(body.imagen_url) ?? null,
        productosRelacionados: relatedSkus,
        tiempoLectura: body.tiempo_lectura?.trim() || '3 min de lectura',
        autor: body.autor?.trim() || 'Equipo Técnico Sergel Perú',
        fechaPublicacion: new Date().toISOString().slice(0, 10),
        publicado: true,
        destacado: Boolean(body.destacado),
      })
      .returning();

    return mapBlogRow(inserted);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to create blog post:', error);
    throw new Error('No se pudo publicar el artículo en el blog.', { cause: error });
  }
}

export async function updateBlogPostDb(
  id: number,
  body: Omit<Partial<BlogPost>, 'contenido'> & { contenido?: string | string[] }
): Promise<BlogPost> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'ID de artículo inválido.');
  }

  try {
    await ensureSeeded();
    const rows = await db.select().from(blogPosts).where(eq(blogPosts.id, id));
    const current = rows[0];
    if (!current) {
      throw new HttpError(404, 'Artículo no encontrado.');
    }

    let nextContenido = current.contenido;
    if (Array.isArray(body.contenido)) {
      nextContenido = body.contenido.map((p) => String(p).trim()).filter(Boolean);
    } else if (typeof body.contenido === 'string' && body.contenido.trim()) {
      nextContenido = body.contenido
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
    }

    let nextRelated = current.productosRelacionados;
    if (Array.isArray(body.productos_relacionados)) {
      const validProds = await db.select({ sku: productos.sku }).from(productos);
      const validSkuSet = new Set(validProds.map((p) => p.sku));
      nextRelated = body.productos_relacionados
        .map((s) => String(s).trim().toUpperCase())
        .filter((s) => validSkuSet.has(s));
    }

    const [updated] = await db
      .update(blogPosts)
      .set({
        titulo:
          typeof body.titulo === 'string' && body.titulo.trim()
            ? body.titulo.trim()
            : current.titulo,
        categoria:
          typeof body.categoria === 'string' && body.categoria.trim()
            ? body.categoria.trim()
            : current.categoria,
        resumen:
          typeof body.resumen === 'string' && body.resumen.trim()
            ? body.resumen.trim()
            : current.resumen,
        contenido: nextContenido,
        imagenUrl:
          body.imagen_url !== undefined
            ? sanitizeSafeMediaUrl(body.imagen_url) ?? null
            : current.imagenUrl,
        productosRelacionados: nextRelated,
        tiempoLectura:
          typeof body.tiempo_lectura === 'string' && body.tiempo_lectura.trim()
            ? body.tiempo_lectura.trim()
            : current.tiempoLectura,
        autor:
          typeof body.autor === 'string' && body.autor.trim() ? body.autor.trim() : current.autor,
        publicado: body.publicado !== undefined ? Boolean(body.publicado) : current.publicado,
        destacado: body.destacado !== undefined ? Boolean(body.destacado) : current.destacado,
      })
      .where(eq(blogPosts.id, id))
      .returning();

    return mapBlogRow(updated);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to update blog post:', error);
    throw new Error('No se pudo actualizar el artículo.', { cause: error });
  }
}

export async function updateContenidoWebDb(body: Partial<ContenidoWeb>): Promise<{
  contenido_web: ContenidoWeb;
  snapshot: CatalogoSnapshot;
}> {
  try {
    await ensureSeeded();
    const updatedWeb = await db.transaction(async (tx) => {
      const rows = await tx.select().from(contenidoWeb).where(eq(contenidoWeb.id, 1)).for('update');
      const current = rows[0];
      if (!current) {
        throw new HttpError(404, 'Contenido web no encontrado.');
      }

      const [saved] = await tx
        .update(contenidoWeb)
        .set({
          heroEtiqueta:
            typeof body.hero_etiqueta === 'string'
              ? body.hero_etiqueta.trim()
              : current.heroEtiqueta,
          heroTitulo:
            typeof body.hero_titulo === 'string' ? body.hero_titulo.trim() : current.heroTitulo,
          heroSubtitulo:
            typeof body.hero_subtitulo === 'string'
              ? body.hero_subtitulo.trim()
              : current.heroSubtitulo,
          heroImagenUrl:
            body.hero_imagen_url !== undefined
              ? sanitizeSafeMediaUrl(body.hero_imagen_url) ?? current.heroImagenUrl
              : current.heroImagenUrl,
          razonSocial:
            typeof body.razon_social === 'string' ? body.razon_social.trim() : current.razonSocial,
          ruc: typeof body.ruc === 'string' ? body.ruc.trim() : current.ruc,
          garantiaTexto:
            typeof body.garantia_texto === 'string'
              ? body.garantia_texto.trim()
              : current.garantiaTexto,
          bancosTexto:
            typeof body.bancos_texto === 'string' ? body.bancos_texto.trim() : current.bancosTexto,
          direccionAlmacen:
            typeof body.direccion_almacen === 'string'
              ? body.direccion_almacen.trim()
              : current.direccionAlmacen,
          facebookUrl:
            body.facebook_url !== undefined
              ? sanitizeSafeMediaUrl(body.facebook_url) ?? null
              : current.facebookUrl,
        })
        .where(eq(contenidoWeb.id, 1))
        .returning();

      return mapContenidoRow(saved);
    });

    const snapshot = await getPublicCatalogoSnapshot();
    return { contenido_web: updatedWeb, snapshot };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to update contenido_web:', error);
    throw new Error('No se pudo actualizar el contenido web.', { cause: error });
  }
}

export async function addAuthorizedAdminDb(
  rawEmail: string,
  addedByEmail: string
): Promise<AuthorizedAdmin[]> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    throw new HttpError(400, 'Ingresa un correo electrónico Google válido.');
  }

  try {
    await ensureSeeded();
    await db
      .insert(authorizedAdmins)
      .values({ email, addedBy: addedByEmail })
      .onConflictDoNothing({ target: authorizedAdmins.email });

    const rows = await db.select().from(authorizedAdmins).orderBy(authorizedAdmins.id);
    return rows.map((a) => ({
      id: a.id,
      email: a.email,
      added_by: a.addedBy,
      created_at: a.createdAt.toISOString(),
    }));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to add authorized admin:', error);
    throw new Error('No se pudo agregar el administrador autorizado.', { cause: error });
  }
}

export async function removeAuthorizedAdminDb(
  rawEmail: string,
  requesterEmail: string
): Promise<AuthorizedAdmin[]> {
  const email = rawEmail.trim().toLowerCase();
  if (email === requesterEmail.trim().toLowerCase()) {
    throw new HttpError(400, 'No puedes revocar tu propio acceso mientras estás conectado.');
  }

  try {
    await ensureSeeded();
    await db.transaction(async (tx) => {
      const all = await tx.select().from(authorizedAdmins);
      if (all.length <= 1) {
        throw new HttpError(400, 'Debe existir al menos un correo administrador autorizado.');
      }
      await tx.delete(authorizedAdmins).where(eq(authorizedAdmins.email, email));
      await tx.delete(users).where(eq(users.email, email));
    });

    const rows = await db.select().from(authorizedAdmins).orderBy(authorizedAdmins.id);
    return rows.map((a) => ({
      id: a.id,
      email: a.email,
      added_by: a.addedBy,
      created_at: a.createdAt.toISOString(),
    }));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Failed to remove authorized admin:', error);
    throw new Error('No se pudo revocar el acceso del administrador.', { cause: error });
  }
}

export async function resetDatabaseToSeedDb(currentAdminEmail: string): Promise<ErpDatabase> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(operacionesDetalle);
      await tx.delete(operacionesVenta);
      await tx.delete(movimientosInventario);
      await tx.delete(blogPosts);
      await tx.delete(productos);
      await tx.delete(contenidoWeb);
      await tx.delete(configuracionGlobal);
      await insertErpDataset(tx, structuredClone(INITIAL_DB));
    });
    seedDone = true;
    return await getFullErpDatabase(currentAdminEmail);
  } catch (error) {
    console.error('Failed to reset Cloud SQL database to demo seed:', error);
    throw new Error('No se pudo restaurar la base de datos de demostración.', { cause: error });
  }
}
