export type CategoriaBomba =
  | 'Periféricas'
  | 'Centrífugas'
  | 'Sumergibles'
  | 'Presión Constante'
  | 'Motobombas'
  | 'Accesorios';

export type MarcaBomba = 'Pedrollo' | 'Pentax' | 'Hidrostal' | 'Leo' | 'Grundfos';

export type VoltajeBomba =
  | 'Monofásico 220V'
  | 'Trifásico 220/380V'
  | 'Combustión'
  | 'No aplica';

export type EstadoStock = 'DISPONIBLE' | 'AGOTADO' | 'A_PEDIDO';

export type AplicacionWizard =
  | 'domestico'
  | 'presion'
  | 'achique'
  | 'agricola'
  | 'piscina';

export interface ConfiguracionGlobal {
  id: number;
  tipo_cambio_usd_pen: number;
  whatsapp_ventas: string;
  margen_minimo_pct: number;
  mensaje_base_wa: string;
  updated_at: string;
}

export interface Producto {
  id: number;
  sku: string;
  nombre: string;
  slug: string;
  categoria: CategoriaBomba;
  marca: MarcaBomba;
  potencia_hp: number | null;
  voltaje: VoltajeBomba;
  caudal_max: number | null;
  altura_max: number | null;
  succion_descarga: string | null;
  amperaje: string | null;
  tipo_impulsor: string | null;
  aplicaciones: AplicacionWizard[];
  precio_usd: number;
  costo_usd: number;
  stock_actual: number;
  stock_minimo: number;
  estado_stock: EstadoStock;
  descripcion: string;
  ficha_pdf_url: string;
  imagen_url?: string;
  video_url?: string;
  es_kit: boolean;
  incluye_kit?: string[];
  accesorios_recomendados?: string[];
  activo: boolean;
  created_at: string;
}

export interface ContenidoWeb {
  hero_etiqueta: string;
  hero_titulo: string;
  hero_subtitulo: string;
  hero_imagen_url: string;
  razon_social: string;
  ruc: string;
  garantia_texto: string;
  bancos_texto: string;
  direccion_almacen: string;
  facebook_url?: string;
}

export type TipoMovimiento = 'INGRESO' | 'SALIDA' | 'AJUSTE';

export interface MovimientoInventario {
  id: number;
  producto_id: number;
  sku: string;
  producto_nombre: string;
  tipo_movimiento: TipoMovimiento;
  cantidad: number;
  stock_resultante: number;
  costo_unitario_usd: number | null;
  tipo_cambio: number | null;
  documento_referencia: string;
  observaciones: string;
  usuario: string;
  fecha_movimiento: string;
}

export type CondicionPago = 'CONTADO' | 'CREDITO';
export type EstadoCobro = 'PENDIENTE' | 'PARCIAL' | 'PAGADO';
export type EstadoSunat = 'NO_EMITIDO' | 'PENDIENTE' | 'EMITIDO' | 'ANULADO';
export type TipoComprobante = 'BOLETA' | 'FACTURA';
export type TipoDocCliente = 'DNI' | 'RUC' | 'CE';

export interface OperacionDetalle {
  id: number;
  producto_id: number;
  sku: string;
  nombre: string;
  cantidad: number;
  precio_unitario_usd: number;
  precio_unitario_pen: number;
  subtotal_pen: number;
}

export interface OperacionVenta {
  id: number;
  codigo_operacion: string;
  cliente_nombre_razon: string;
  cliente_tipo_doc: TipoDocCliente;
  cliente_num_doc: string;
  cliente_telefono: string;
  direccion_envio: string;
  condicion_pago: CondicionPago;
  dias_credito?: number;
  fecha_vencimiento: string | null;
  numero_operacion_banco?: string;
  moneda: 'PEN' | 'USD';
  tipo_cambio: number;
  total_operacion: number;
  monto_pagado: number;
  estado_cobro: EstadoCobro;
  estado_sunat: EstadoSunat;
  tipo_comprobante: TipoComprobante;
  serie_correlativo_sunat: string | null;
  fecha_emision_sunat: string | null;
  pdf_comprobante_url?: string | null;
  created_at: string;
  detalles: OperacionDetalle[];
}

export interface BlogPost {
  id: number;
  slug: string;
  titulo: string;
  categoria: string;
  resumen: string;
  contenido: string[];
  imagen_url?: string;
  productos_relacionados?: string[];
  tiempo_lectura: string;
  autor: string;
  fecha_publicacion: string;
  publicado: boolean;
  destacado?: boolean;
}

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  skus_recomendados?: string[];
  preguntas_sugeridas?: string[];
}

export interface AdvisorResponse {
  respuesta: string;
  skus_recomendados: string[];
  preguntas_sugeridas: string[];
}

export interface CatalogoSnapshot {
  generated_at: string;
  configuracion: ConfiguracionGlobal;
  contenido_web: ContenidoWeb;
  productos: Producto[];
  blog_posts: BlogPost[];
}

export interface AuthorizedAdmin {
  id: number;
  email: string;
  added_by: string;
  created_at: string;
}

export interface ErpDatabase {
  configuracion: ConfiguracionGlobal;
  contenido_web: ContenidoWeb;
  productos: Producto[];
  movimientos: MovimientoInventario[];
  ventas: OperacionVenta[];
  blog_posts: BlogPost[];
  authorized_admins?: AuthorizedAdmin[];
  current_admin_email?: string;
}

export interface CartItem {
  producto: Producto;
  cantidad: number;
}
