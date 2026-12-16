import type { EstadoCobro, EstadoStock, EstadoSunat, TipoMovimiento } from '../types/erp.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function parseNonNegativeFinite(value: unknown): number | null {
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function parseOptionalNullableNonNegative(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function sanitizeSafeMediaUrl(rawUrl?: string | null): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? undefined : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function escapeCsvCell(val: string | number | null | undefined): string {
  let str = String(val ?? '');
  if (/^[\s\t\r]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r') ||
    str.startsWith("'")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function aggregateSaleItems(
  items: Array<{ producto_id: number; cantidad: number }>
): {
  requestedByProduct: Map<number, number>;
  normalizedItems: Array<{ producto_id: number; cantidad: number }>;
  sortedProdIds: number[];
} {
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'Complete los datos del cliente y al menos un producto.');
  }
  const requestedByProduct = new Map<number, number>();
  const normalizedItems: Array<{ producto_id: number; cantidad: number }> = [];

  for (const item of items) {
    const prodId = Number(item.producto_id);
    const qty = Number(item.cantidad);
    if (!Number.isInteger(prodId) || prodId <= 0) {
      throw new HttpError(400, 'ID de producto inválido en la venta.');
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new HttpError(400, 'La cantidad de cada ítem debe ser un número entero mayor a 0.');
    }
    requestedByProduct.set(prodId, (requestedByProduct.get(prodId) ?? 0) + qty);
    normalizedItems.push({ producto_id: prodId, cantidad: qty });
  }

  return {
    requestedByProduct,
    normalizedItems,
    sortedProdIds: Array.from(requestedByProduct.keys()).sort((a, b) => a - b),
  };
}

export function validateStockAvailability(
  requestedByProduct: Map<number, number>,
  productMap: Map<number, { sku: string; stockActual: number }>
): void {
  for (const [prodId, totalRequested] of requestedByProduct.entries()) {
    const prod = productMap.get(prodId);
    if (!prod) {
      throw new HttpError(404, `Producto ID ${prodId} no encontrado.`);
    }
    if (prod.stockActual < totalRequested) {
      throw new HttpError(
        400,
        `Stock insuficiente para ${prod.sku} (disponible: ${prod.stockActual}, solicitado total: ${totalRequested}).`
      );
    }
  }
}

export function applyStockMovement(params: {
  sku: string;
  stockActual: number;
  estadoStock: EstadoStock;
  tipoMovimiento: TipoMovimiento;
  cantidad: number;
}): { nuevoStock: number; nextEstado: EstadoStock; qty: number } {
  const qty = Math.floor(Number(params.cantidad));
  if (
    !Number.isFinite(qty) ||
    qty < 0 ||
    (params.tipoMovimiento !== 'AJUSTE' && qty <= 0)
  ) {
    throw new HttpError(400, 'Cantidad o producto inválido para movimiento de inventario.');
  }

  let nuevoStock = params.stockActual;
  if (params.tipoMovimiento === 'INGRESO') {
    nuevoStock = params.stockActual + qty;
  } else if (params.tipoMovimiento === 'SALIDA') {
    if (params.stockActual < qty) {
      throw new HttpError(
        400,
        `Stock insuficiente para el SKU ${params.sku}. Disponible: ${params.stockActual} un.`
      );
    }
    nuevoStock = params.stockActual - qty;
  } else {
    nuevoStock = qty;
  }

  let nextEstado: EstadoStock = params.estadoStock;
  if (params.estadoStock !== 'A_PEDIDO') {
    nextEstado = nuevoStock > 0 ? 'DISPONIBLE' : 'AGOTADO';
  } else if (nuevoStock > 0) {
    nextEstado = 'DISPONIBLE';
  }

  return { nuevoStock, nextEstado, qty };
}

export function computeSaleFinancials(params: {
  normalizedItems: Array<{ producto_id: number; cantidad: number }>;
  productMap: Map<number, { id: number; sku: string; nombre: string; precioUsd: number }>;
  tipoCambio: number;
  condicionPago: 'CONTADO' | 'CREDITO';
  diasCredito?: number;
  nowMs?: number;
}): {
  lineDetails: Array<{
    producto_id: number;
    sku: string;
    nombre: string;
    cantidad: number;
    precio_unitario_usd: number;
    precio_unitario_pen: number;
    subtotal_pen: number;
  }>;
  totalPen: number;
  montoPagado: number;
  estadoCobro: EstadoCobro;
  diasCredito: number | null;
  fechaVencimiento: string | null;
} {
  const lineDetails = params.normalizedItems.map((item) => {
    const prod = params.productMap.get(item.producto_id)!;
    const unitPen = round2(prod.precioUsd * params.tipoCambio);
    const subPen = round2(unitPen * item.cantidad);
    return {
      producto_id: prod.id,
      sku: prod.sku,
      nombre: prod.nombre,
      cantidad: item.cantidad,
      precio_unitario_usd: prod.precioUsd,
      precio_unitario_pen: unitPen,
      subtotal_pen: subPen,
    };
  });

  const totalPen = round2(lineDetails.reduce((acc, d) => acc + d.subtotal_pen, 0));
  const isContado = params.condicionPago === 'CONTADO';
  const rawDias = Number(params.diasCredito ?? 15);
  const diasCredito = !isContado
    ? Math.max(1, Math.min(365, Number.isFinite(rawDias) ? Math.floor(rawDias) : 15))
    : null;
  const nowMs = params.nowMs ?? Date.now();
  const fechaVencimiento =
    !isContado && diasCredito
      ? new Date(nowMs + diasCredito * 86400000).toISOString().slice(0, 10)
      : null;

  return {
    lineDetails,
    totalPen,
    montoPagado: isContado ? totalPen : 0,
    estadoCobro: isContado ? 'PAGADO' : 'PENDIENTE',
    diasCredito,
    fechaVencimiento,
  };
}

export function computeAbonoState(params: {
  totalOperacion: number;
  montoPagadoActual: number;
  estadoCobroActual: EstadoCobro;
  estadoSunatActual: EstadoSunat;
  nextEstadoSunat?: EstadoSunat;
  abonoMonto?: number;
}): { nextPagado: number; nextEstadoCobro: EstadoCobro } {
  const wasAnulado = params.estadoSunatActual === 'ANULADO';
  const nextAnulado = params.nextEstadoSunat === 'ANULADO';

  if (params.abonoMonto === undefined) {
    return {
      nextPagado: params.montoPagadoActual,
      nextEstadoCobro: params.estadoCobroActual,
    };
  }

  if (wasAnulado || nextAnulado) {
    throw new HttpError(400, 'No se pueden registrar abonos en una venta anulada.');
  }

  const abono = Number(params.abonoMonto);
  if (!Number.isFinite(abono) || abono <= 0) {
    throw new HttpError(400, 'El monto del abono debe ser mayor a 0.');
  }

  const nextPagado = Math.min(params.totalOperacion, round2(params.montoPagadoActual + abono));
  const nextEstadoCobro: EstadoCobro =
    nextPagado >= params.totalOperacion - 0.01
      ? 'PAGADO'
      : nextPagado > 0
        ? 'PARCIAL'
        : 'PENDIENTE';

  return { nextPagado, nextEstadoCobro };
}
