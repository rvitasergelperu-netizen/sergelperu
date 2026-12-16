import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { AplicacionWizard } from '../types/erp.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authorizedAdmins = pgTable('authorized_admins', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  addedBy: text('added_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const configuracionGlobal = pgTable('configuracion_global', {
  id: integer('id').primaryKey(),
  tipoCambioUsdPen: doublePrecision('tipo_cambio_usd_pen').notNull(),
  whatsappVentas: text('whatsapp_ventas').notNull(),
  margenMinimoPct: doublePrecision('margen_minimo_pct').notNull(),
  mensajeBaseWa: text('mensaje_base_wa').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const contenidoWeb = pgTable('contenido_web', {
  id: integer('id').primaryKey(),
  heroEtiqueta: text('hero_etiqueta').notNull(),
  heroTitulo: text('hero_titulo').notNull(),
  heroSubtitulo: text('hero_subtitulo').notNull(),
  heroImagenUrl: text('hero_imagen_url').notNull(),
  razonSocial: text('razon_social').notNull(),
  ruc: text('ruc').notNull(),
  garantiaTexto: text('garantia_texto').notNull(),
  bancosTexto: text('bancos_texto').notNull(),
  direccionAlmacen: text('direccion_almacen').notNull(),
  facebookUrl: text('facebook_url'),
});

export const productos = pgTable('productos', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  nombre: text('nombre').notNull(),
  slug: text('slug').notNull(),
  categoria: text('categoria').notNull(),
  marca: text('marca').notNull(),
  potenciaHp: doublePrecision('potencia_hp'),
  voltaje: text('voltaje').notNull(),
  caudalMax: doublePrecision('caudal_max'),
  alturaMax: doublePrecision('altura_max'),
  succionDescarga: text('succion_descarga'),
  amperaje: text('amperaje'),
  tipoImpulsor: text('tipo_impulsor'),
  aplicaciones: jsonb('aplicaciones').$type<AplicacionWizard[]>().notNull(),
  precioUsd: doublePrecision('precio_usd').notNull(),
  costoUsd: doublePrecision('costo_usd').notNull(),
  stockActual: integer('stock_actual').notNull().default(0),
  stockMinimo: integer('stock_minimo').notNull().default(2),
  estadoStock: text('estado_stock').notNull().default('DISPONIBLE'),
  descripcion: text('descripcion').notNull().default(''),
  fichaPdfUrl: text('ficha_pdf_url').notNull(),
  imagenUrl: text('imagen_url'),
  videoUrl: text('video_url'),
  esKit: boolean('es_kit').notNull().default(false),
  incluyeKit: jsonb('incluye_kit').$type<string[]>().notNull(),
  accesoriosRecomendados: jsonb('accesorios_recomendados').$type<string[]>().notNull(),
  activo: boolean('activo').notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const movimientosInventario = pgTable('movimientos_inventario', {
  id: serial('id').primaryKey(),
  productoId: integer('producto_id')
    .notNull()
    .references(() => productos.id, { onDelete: 'restrict' }),
  sku: text('sku').notNull(),
  productoNombre: text('producto_nombre').notNull(),
  tipoMovimiento: text('tipo_movimiento').notNull(),
  cantidad: integer('cantidad').notNull(),
  stockResultante: integer('stock_resultante').notNull(),
  costoUnitarioUsd: doublePrecision('costo_unitario_usd'),
  tipoCambio: doublePrecision('tipo_cambio'),
  documentoReferencia: text('documento_referencia').notNull(),
  observaciones: text('observaciones').notNull().default(''),
  usuario: text('usuario').notNull(),
  fechaMovimiento: text('fecha_movimiento').notNull(),
});

export const operacionesVenta = pgTable('operaciones_venta', {
  id: serial('id').primaryKey(),
  codigoOperacion: text('codigo_operacion').notNull().unique(),
  clienteNombreRazon: text('cliente_nombre_razon').notNull(),
  clienteTipoDoc: text('cliente_tipo_doc').notNull(),
  clienteNumDoc: text('cliente_num_doc').notNull(),
  clienteTelefono: text('cliente_telefono').notNull().default(''),
  direccionEnvio: text('direccion_envio').notNull().default(''),
  condicionPago: text('condicion_pago').notNull(),
  diasCredito: integer('dias_credito'),
  fechaVencimiento: text('fecha_vencimiento'),
  numeroOperacionBanco: text('numero_operacion_banco'),
  moneda: text('moneda').notNull().default('PEN'),
  tipoCambio: doublePrecision('tipo_cambio').notNull(),
  totalOperacion: doublePrecision('total_operacion').notNull(),
  montoPagado: doublePrecision('monto_pagado').notNull().default(0),
  estadoCobro: text('estado_cobro').notNull(),
  estadoSunat: text('estado_sunat').notNull(),
  tipoComprobante: text('tipo_comprobante').notNull(),
  serieCorrelativoSunat: text('serie_correlativo_sunat'),
  fechaEmisionSunat: text('fecha_emision_sunat'),
  pdfComprobanteUrl: text('pdf_comprobante_url'),
  createdAt: text('created_at').notNull(),
});

export const operacionesDetalle = pgTable('operaciones_detalle', {
  id: serial('id').primaryKey(),
  ventaId: integer('venta_id')
    .notNull()
    .references(() => operacionesVenta.id, { onDelete: 'cascade' }),
  productoId: integer('producto_id')
    .notNull()
    .references(() => productos.id, { onDelete: 'restrict' }),
  sku: text('sku').notNull(),
  nombre: text('nombre').notNull(),
  cantidad: integer('cantidad').notNull(),
  precioUnitarioUsd: doublePrecision('precio_unitario_usd').notNull(),
  precioUnitarioPen: doublePrecision('precio_unitario_pen').notNull(),
  subtotalPen: doublePrecision('subtotal_pen').notNull(),
});

export const blogPosts = pgTable('blog_posts', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titulo: text('titulo').notNull(),
  categoria: text('categoria').notNull(),
  resumen: text('resumen').notNull(),
  contenido: jsonb('contenido').$type<string[]>().notNull(),
  imagenUrl: text('imagen_url'),
  productosRelacionados: jsonb('productos_relacionados').$type<string[]>().notNull(),
  tiempoLectura: text('tiempo_lectura').notNull(),
  autor: text('autor').notNull(),
  fechaPublicacion: text('fecha_publicacion').notNull(),
  publicado: boolean('publicado').notNull().default(true),
  destacado: boolean('destacado').notNull().default(false),
});

export const productosRelations = relations(productos, ({ many }) => ({
  movimientos: many(movimientosInventario),
  detallesVenta: many(operacionesDetalle),
}));

export const movimientosRelations = relations(movimientosInventario, ({ one }) => ({
  producto: one(productos, {
    fields: [movimientosInventario.productoId],
    references: [productos.id],
  }),
}));

export const operacionesVentaRelations = relations(operacionesVenta, ({ many }) => ({
  detalles: many(operacionesDetalle),
}));

export const operacionesDetalleRelations = relations(operacionesDetalle, ({ one }) => ({
  venta: one(operacionesVenta, {
    fields: [operacionesDetalle.ventaId],
    references: [operacionesVenta.id],
  }),
  producto: one(productos, {
    fields: [operacionesDetalle.productoId],
    references: [productos.id],
  }),
}));
