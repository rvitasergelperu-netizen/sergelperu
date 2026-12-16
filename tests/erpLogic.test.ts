import { describe, expect, it } from 'vitest';
import { INITIAL_DB } from '../src/data/seed.ts';
import {
  HttpError,
  aggregateSaleItems,
  applyStockMovement,
  computeAbonoState,
  computeSaleFinancials,
  escapeCsvCell,
  parseNonNegativeFinite,
  parseOptionalNullableNonNegative,
  round2,
  sanitizeSafeMediaUrl,
  validateStockAvailability,
} from '../src/db/erpLogic.ts';

describe('Integridad de ventas multi-ítem y control de stock', () => {
  it('agrupa líneas repetidas del mismo producto y rechaza exceso de stock', () => {
    const { requestedByProduct, sortedProdIds } = aggregateSaleItems([
      { producto_id: 2, cantidad: 4 },
      { producto_id: 1, cantidad: 1 },
      { producto_id: 2, cantidad: 4 },
    ]);

    expect(sortedProdIds).toEqual([1, 2]);
    expect(requestedByProduct.get(2)).toBe(8);

    const productMap = new Map([
      [1, { sku: 'PED-PKM60', stockActual: 10 }],
      [2, { sku: 'PED-CPM158', stockActual: 5 }],
    ]);

    expect(() => validateStockAvailability(requestedByProduct, productMap)).toThrow(HttpError);
    expect(() => validateStockAvailability(requestedByProduct, productMap)).toThrow(
      /Stock insuficiente para PED-CPM158/
    );
  });

  it('rechaza cantidades negativas, cero o decimales en ventas', () => {
    expect(() => aggregateSaleItems([{ producto_id: 1, cantidad: -5 }])).toThrow(HttpError);
    expect(() => aggregateSaleItems([{ producto_id: 1, cantidad: 0 }])).toThrow(HttpError);
    expect(() => aggregateSaleItems([{ producto_id: 1, cantidad: 1.5 }])).toThrow(HttpError);
    expect(() => aggregateSaleItems([])).toThrow(HttpError);
  });

  it('calcula subtotales redondeados, total y vencimiento en ventas CONTADO y CREDITO', () => {
    const productMap = new Map([
      [1, { id: 1, sku: 'PED-PKM60', nombre: 'Pedrollo PKm 60', precioUsd: 118 }],
      [11, { id: 11, sku: 'LEO-PS01B', nombre: 'Control Automático', precioUsd: 35 }],
    ]);

    const nowMs = Date.UTC(2026, 11, 15);
    const credito = computeSaleFinancials({
      normalizedItems: [
        { producto_id: 1, cantidad: 2 },
        { producto_id: 11, cantidad: 1 },
      ],
      productMap,
      tipoCambio: 3.785,
      condicionPago: 'CREDITO',
      diasCredito: 15,
      nowMs,
    });

    expect(credito.lineDetails[0].precio_unitario_pen).toBe(446.63);
    expect(credito.lineDetails[0].subtotal_pen).toBe(893.26);
    expect(credito.lineDetails[1].subtotal_pen).toBe(132.48);
    expect(credito.totalPen).toBe(1025.74);
    expect(credito.montoPagado).toBe(0);
    expect(credito.estadoCobro).toBe('PENDIENTE');
    expect(credito.fechaVencimiento).toBe('2026-12-30');

    const contado = computeSaleFinancials({
      normalizedItems: [{ producto_id: 11, cantidad: 2 }],
      productMap,
      tipoCambio: 3.785,
      condicionPago: 'CONTADO',
      nowMs,
    });
    expect(contado.montoPagado).toBe(contado.totalPen);
    expect(contado.estadoCobro).toBe('PAGADO');
    expect(contado.fechaVencimiento).toBeNull();
  });
});

describe('Kardex, cobranzas y anulación SUNAT', () => {
  it('aplica ingresos, salidas y ajustes actualizando estado_stock correctamente', () => {
    const salida = applyStockMovement({
      sku: 'PED-PKM60',
      stockActual: 3,
      estadoStock: 'DISPONIBLE',
      tipoMovimiento: 'SALIDA',
      cantidad: 3,
    });
    expect(salida).toEqual({ nuevoStock: 0, nextEstado: 'AGOTADO', qty: 3 });

    const ingreso = applyStockMovement({
      sku: 'PED-PKM60',
      stockActual: 0,
      estadoStock: 'A_PEDIDO',
      tipoMovimiento: 'INGRESO',
      cantidad: 4,
    });
    expect(ingreso).toEqual({ nuevoStock: 4, nextEstado: 'DISPONIBLE', qty: 4 });

    expect(() =>
      applyStockMovement({
        sku: 'PED-PKM60',
        stockActual: 2,
        estadoStock: 'DISPONIBLE',
        tipoMovimiento: 'SALIDA',
        cantidad: 5,
      })
    ).toThrow(/Stock insuficiente/);
  });

  it('bloquea abonos sobre ventas anuladas y actualiza estados parciales/pagados', () => {
    expect(() =>
      computeAbonoState({
        totalOperacion: 1000,
        montoPagadoActual: 0,
        estadoCobroActual: 'PENDIENTE',
        estadoSunatActual: 'ANULADO',
        abonoMonto: 200,
      })
    ).toThrow(/venta anulada/);

    expect(() =>
      computeAbonoState({
        totalOperacion: 1000,
        montoPagadoActual: 0,
        estadoCobroActual: 'PENDIENTE',
        estadoSunatActual: 'EMITIDO',
        nextEstadoSunat: 'ANULADO',
        abonoMonto: 100,
      })
    ).toThrow(/venta anulada/);

    const parcial = computeAbonoState({
      totalOperacion: 1000,
      montoPagadoActual: 250,
      estadoCobroActual: 'PARCIAL',
      estadoSunatActual: 'EMITIDO',
      abonoMonto: 300,
    });
    expect(parcial).toEqual({ nextPagado: 550, nextEstadoCobro: 'PARCIAL' });

    const pagado = computeAbonoState({
      totalOperacion: 1000,
      montoPagadoActual: 550,
      estadoCobroActual: 'PARCIAL',
      estadoSunatActual: 'EMITIDO',
      abonoMonto: 600,
    });
    expect(pagado).toEqual({ nextPagado: 1000, nextEstadoCobro: 'PAGADO' });
  });
});

describe('Validaciones de seguridad, CSV y datos iniciales', () => {
  it('neutraliza fórmulas peligrosas al exportar CSV contable', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-100')).toBe('"\'-100"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('CONSTRUCTORA LIMA S.A.C.')).toBe('CONSTRUCTORA LIMA S.A.C.');
  });

  it('filtra URLs peligrosas y valida números finitos no negativos', () => {
    expect(sanitizeSafeMediaUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeSafeMediaUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(sanitizeSafeMediaUrl('//evil.example/payload.png')).toBeUndefined();
    expect(sanitizeSafeMediaUrl('https://sergelperu.b-cdn.net/productos/pkm60.webp')).toBe(
      'https://sergelperu.b-cdn.net/productos/pkm60.webp'
    );
    expect(sanitizeSafeMediaUrl('/uploads/productos/bomba.png')).toBe('/uploads/productos/bomba.png');

    expect(parseNonNegativeFinite('abc')).toBeNull();
    expect(parseNonNegativeFinite(-10)).toBeNull();
    expect(parseNonNegativeFinite('')).toBeNull();
    expect(parseNonNegativeFinite('125.50')).toBe(125.5);
    expect(parseOptionalNullableNonNegative('')).toBeNull();
    expect(parseOptionalNullableNonNegative('1.5')).toBe(1.5);
  });

  it('mantiene consistencia de totales y SKUs únicos en INITIAL_DB', () => {
    const skus = INITIAL_DB.productos.map((p) => p.sku);
    expect(new Set(skus).size).toBe(skus.length);
    expect(INITIAL_DB.contenido_web.hero_imagen_url).toBe('/src/assets/images/hero_bombas_sergel.webp');

    for (const venta of INITIAL_DB.ventas) {
      const sumSub = round2(venta.detalles.reduce((acc, d) => acc + d.subtotal_pen, 0));
      expect(venta.total_operacion).toBe(sumSub);
    }
  });
});
