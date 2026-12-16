import { escapeCsvCell } from '../db/erpLogic.ts';
import { getFreshIdToken, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type {
  AdvisorResponse,
  AuthorizedAdmin,
  BlogPost,
  CatalogoSnapshot,
  ConfiguracionGlobal,
  ContenidoWeb,
  ErpDatabase,
  MovimientoInventario,
  OperacionVenta,
  Producto,
} from '../types/erp.ts';

async function requestJson<T>(url: string, options?: RequestInit, withAuth = false): Promise<T> {
  const token = withAuth ? await getFreshIdToken() : null;
  if (withAuth && !token) {
    throw new Error('Sesión administrativa requerida.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options?.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Error HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const apiDatos = {
  // Public storefront consumes the /data/catalogo.json snapshot served from Cloud SQL
  getPublicCatalogo: (): Promise<CatalogoSnapshot> =>
    requestJson<CatalogoSnapshot>('/data/catalogo.json'),

  // Google Sign-In + Firebase ID Token verification against /api/erp/bootstrap
  signInAdminWithGoogle: async (): Promise<ErpDatabase> => {
    await signInWithGoogle();
    try {
      return await requestJson<ErpDatabase>('/api/erp/bootstrap', undefined, true);
    } catch (err) {
      await logOut().catch(() => undefined);
      throw err;
    }
  },

  logoutAdmin: async (): Promise<void> => {
    await logOut().catch(() => undefined);
  },

  // Mini-ERP Admin operations (protected by short-lived Firebase ID tokens)
  getErpBootstrap: (): Promise<ErpDatabase> =>
    requestJson<ErpDatabase>('/api/erp/bootstrap', undefined, true),

  addAuthorizedAdmin: (email: string): Promise<{ authorized_admins: AuthorizedAdmin[] }> =>
    requestJson(
      '/api/erp/admins',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
      true
    ),

  removeAuthorizedAdmin: (email: string): Promise<{ authorized_admins: AuthorizedAdmin[] }> =>
    requestJson(
      '/api/erp/admins',
      {
        method: 'DELETE',
        body: JSON.stringify({ email }),
      },
      true
    ),

  updateConfiguracion: (
    payload: Partial<ConfiguracionGlobal>
  ): Promise<{ configuracion: ConfiguracionGlobal; snapshot: CatalogoSnapshot }> =>
    requestJson(
      '/api/erp/configuracion',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      true
    ),

  createProducto: (payload: Partial<Producto>): Promise<Producto> =>
    requestJson(
      '/api/erp/productos',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    ),

  updateProducto: (id: number, payload: Partial<Producto>): Promise<Producto> =>
    requestJson(
      `/api/erp/productos/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      true
    ),

  registrarMovimiento: (payload: {
    producto_id: number;
    tipo_movimiento: 'INGRESO' | 'SALIDA' | 'AJUSTE';
    cantidad: number;
    costo_unitario_usd?: number | null;
    documento_referencia?: string;
    observaciones?: string;
  }): Promise<{ movimiento: MovimientoInventario; producto: Producto }> =>
    requestJson(
      '/api/erp/movimientos',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    ),

  registrarVenta: (payload: {
    cliente_nombre_razon: string;
    cliente_tipo_doc: 'DNI' | 'RUC' | 'CE';
    cliente_num_doc: string;
    cliente_telefono?: string;
    direccion_envio?: string;
    condicion_pago: 'CONTADO' | 'CREDITO';
    dias_credito?: number;
    numero_operacion_banco?: string;
    tipo_comprobante: 'BOLETA' | 'FACTURA';
    items: { producto_id: number; cantidad: number }[];
  }): Promise<{ venta: OperacionVenta; db: ErpDatabase }> =>
    requestJson(
      '/api/erp/ventas',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    ),

  actualizarVenta: (
    id: number,
    payload: {
      abono_monto?: number;
      numero_operacion_banco?: string;
      estado_sunat?: OperacionVenta['estado_sunat'];
      tipo_comprobante?: OperacionVenta['tipo_comprobante'];
      serie_correlativo_sunat?: string | null;
      fecha_emision_sunat?: string | null;
      pdf_comprobante_url?: string | null;
    }
  ): Promise<OperacionVenta> =>
    requestJson(
      `/api/erp/ventas/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    ),

  askAdvisor: (
    message: string,
    history: Array<{ role: 'user' | 'model'; text: string }>
  ): Promise<AdvisorResponse> =>
    requestJson<AdvisorResponse>('/api/asesor', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),

  createBlogPost: (payload: {
    titulo: string;
    categoria: string;
    resumen: string;
    contenido: string;
    imagen_url?: string;
    productos_relacionados?: string[];
    tiempo_lectura?: string;
    autor?: string;
  }): Promise<BlogPost> =>
    requestJson(
      '/api/erp/blog',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    ),

  updateBlogPost: (id: number, payload: Partial<BlogPost>): Promise<BlogPost> =>
    requestJson(
      `/api/erp/blog/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    ),

  toggleBlogPost: (id: number, publicado: boolean): Promise<BlogPost> =>
    requestJson(
      `/api/erp/blog/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ publicado }),
      },
      true
    ),

  updateContenidoWeb: (
    payload: Partial<ContenidoWeb>
  ): Promise<{ contenido_web: ContenidoWeb; snapshot: CatalogoSnapshot }> =>
    requestJson(
      '/api/erp/contenido-web',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      true
    ),

  uploadMedia: async (
    file: File,
    folder: 'productos' | 'hero' | 'videos' | 'blog' = 'productos'
  ): Promise<{ url: string; storage: 'bunny' | 'local' }> => {
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsDataURL(file);
    });
    return requestJson(
      '/api/erp/media/upload',
      {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64,
          folder,
        }),
      },
      true
    );
  },

  resetDemo: (): Promise<ErpDatabase> =>
    requestJson(
      '/api/erp/reset-demo',
      {
        method: 'POST',
        body: JSON.stringify({ confirm: 'RESTAURAR' }),
      },
      true
    ),
};

export function formatPen(usd: number, tipoCambio: number): string {
  const pen = usd * tipoCambio;
  return `S/ ${pen.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPenRaw(pen: number): string {
  return `S/ ${pen.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUsd(usd: number): string {
  return `USD ${usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportVentasCsv(ventas: OperacionVenta[]): void {
  const headers = [
    'Codigo Operacion',
    'Fecha Emision',
    'Tipo Comprobante',
    'Serie y Correlativo SUNAT',
    'Estado SUNAT',
    'Tipo Doc Cliente',
    'Numero Doc',
    'Razon Social / Nombre',
    'Condicion Pago',
    'Estado Cobro',
    'Tipo Cambio',
    'Base Imponible PEN',
    'IGV 18% PEN',
    'Total Operacion PEN',
    'Monto Pagado PEN',
    'Saldo Pendiente PEN',
  ];

  const rows = ventas.map((v) => {
    const base = +(v.total_operacion / 1.18).toFixed(2);
    const igv = +(v.total_operacion - base).toFixed(2);
    const saldo = Math.max(0, +(v.total_operacion - v.monto_pagado).toFixed(2));
    return [
      v.codigo_operacion,
      v.fecha_emision_sunat || v.created_at.slice(0, 10),
      v.tipo_comprobante,
      v.serie_correlativo_sunat || 'POR ASIGNAR',
      v.estado_sunat,
      v.cliente_tipo_doc,
      v.cliente_num_doc,
      v.cliente_nombre_razon,
      v.condicion_pago,
      v.estado_cobro,
      v.tipo_cambio.toFixed(3),
      base.toFixed(2),
      igv.toFixed(2),
      v.total_operacion.toFixed(2),
      v.monto_pagado.toFixed(2),
      saldo.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM for Microsoft Excel compatibility in Peru
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `registro-ventas-sunat-sergel-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
