import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Minus, Plus, Trash2, X } from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap.ts';
import { formatPen, formatPenRaw, formatUsd } from '../services/apiDatos.ts';
import type { CartItem, ConfiguracionGlobal, Producto } from '../types/erp.ts';
import { PumpIllustration } from './PumpIllustration.tsx';

const PREVIOUS_QUOTE_STORAGE_KEY = 'sergel_prev_quote_skus_v1';

function readPreviousQuoteSkus(): string[] {
  try {
    const raw = window.localStorage.getItem(PREVIOUS_QUOTE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

interface QuoteCartDrawerProps {
  open: boolean;
  items: CartItem[];
  allProductos: Producto[];
  config: ConfiguracionGlobal;
  onClose: () => void;
  onAddToCart: (producto: Producto) => void;
  onUpdateQty: (sku: string, delta: number) => void;
  onRemoveItem: (sku: string) => void;
  onClearCart: () => void;
}

export function QuoteCartDrawer({
  open,
  items,
  allProductos,
  config,
  onClose,
  onAddToCart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: QuoteCartDrawerProps) {
  const [razonSocial, setRazonSocial] = useState('');
  const [documento, setDocumento] = useState('');
  const [comprobante, setComprobante] = useState<'Factura' | 'Boleta'>('Factura');
  const [destino, setDestino] = useState('Lima Metropolitana');
  const [copied, setCopied] = useState(false);
  const [prevQuoteSkus, setPrevQuoteSkus] = useState<string[]>(() => readPreviousQuoteSkus());

  const tc = config.tipo_cambio_usd_pen;
  const drawerRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(open, drawerRef, onClose);

  // Persist current quoted SKUs as prior quote context whenever user has items in quote
  useEffect(() => {
    if (items.length === 0) return;
    const activeSkus = items.map((i) => i.producto.sku);
    setPrevQuoteSkus(activeSkus);
    try {
      window.localStorage.setItem(PREVIOUS_QUOTE_STORAGE_KEY, JSON.stringify(activeSkus));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [items]);

  const handleClearPrevHistory = () => {
    setPrevQuoteSkus([]);
    try {
      window.localStorage.removeItem(PREVIOUS_QUOTE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const productosSugeridos = useMemo(() => {
    const sourceSkus = items.length > 0 ? items.map((i) => i.producto.sku) : prevQuoteSkus;
    if (sourceSkus.length === 0) return [];

    const sourceProducts = sourceSkus
      .map((sku) => allProductos.find((p) => p.sku === sku))
      .filter((p): p is Producto => Boolean(p));

    if (sourceProducts.length === 0) return [];

    const inCartSkus = new Set(items.map((i) => i.producto.sku));
    const sourceSet = new Set(sourceSkus);
    const available = allProductos.filter(
      (p) => !inCartSkus.has(p.sku) && !(p.stock_actual === 0 && p.estado_stock === 'AGOTADO')
    );

    // 1. Explicit compatible accessories defined on the quoted products
    const prioritySkus: string[] = [];
    for (const prod of sourceProducts) {
      for (const rel of prod.accesorios_recomendados ?? []) {
        if (!inCartSkus.has(rel) && !prioritySkus.includes(rel)) {
          prioritySkus.push(rel);
        }
      }
    }

    const prioritized = prioritySkus
      .map((sku) => available.find((p) => p.sku === sku))
      .filter((p): p is Producto => Boolean(p));

    // 2. Compatible accessories sharing applications with the quoted items
    const sourceApps = new Set(sourceProducts.flatMap((p) => p.aplicaciones));
    const compatibleAccesorios = available.filter(
      (p) =>
        p.categoria === 'Accesorios' &&
        !prioritySkus.includes(p.sku) &&
        !sourceSet.has(p.sku) &&
        p.aplicaciones.some((app) => sourceApps.has(app))
    );

    // 3. Complementary equipment or kits for the same application (excluding already quoted SKUs)
    const complementaryEquipos = available.filter(
      (p) =>
        p.categoria !== 'Accesorios' &&
        !prioritySkus.includes(p.sku) &&
        !sourceSet.has(p.sku) &&
        p.aplicaciones.some((app) => sourceApps.has(app))
    );

    return [...prioritized, ...compatibleAccesorios, ...complementaryEquipos].slice(0, 4);
  }, [items, prevQuoteSkus, allProductos]);

  if (!open) return null;

  const totalUsd = items.reduce((sum, item) => sum + item.producto.precio_usd * item.cantidad, 0);
  const totalPen = totalUsd * tc;

  const buildWhatsAppMessage = () => {
    const header =
      config.mensaje_base_wa ||
      '¡Hola SERGEL PERÚ! Deseo solicitar la cotización formal de los siguientes equipos:';
    const lines = items.map((item) => {
      const qtyStr = String(item.cantidad).padStart(2, '0');
      const unitUsd = item.producto.precio_usd.toFixed(2);
      const unitPen = (item.producto.precio_usd * tc).toFixed(2);
      return `• ${qtyStr} un. | ${item.producto.nombre.toUpperCase()} [SKU: ${item.producto.sku}]\n  Precio Ref. Unit.: USD ${unitUsd} / S/ ${unitPen}`;
    });

    return [
      header,
      '',
      ...lines,
      '',
      `*TOTAL ESTIMADO:* USD ${totalUsd.toFixed(2)} | S/ ${totalPen.toFixed(2)} (Incluye IGV)`,
      `(Tipo de cambio referencial: S/ ${tc.toFixed(3)})`,
      '',
      'Mis datos para emisión y coordinación:',
      `- Razón Social / Nombre: ${razonSocial.trim() || '[Completar aquí]'}`,
      `- RUC / DNI: ${documento.trim() || '[Completar aquí]'}`,
      `- Tipo de Comprobante: ${comprobante}`,
      `- Destino de Entrega: ${destino.trim() || '[Lima Distrito / Agencia de Envíos en Provincia]'}`,
    ].join('\n');
  };

  const whatsappText = buildWhatsAppMessage();
  const whatsappUrl = `https://wa.me/${config.whatsapp_ventas}?text=${encodeURIComponent(whatsappText)}`;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(whatsappText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fall through to legacy textarea copy fallback
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = whatsappText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore copy failure in strictly sandboxed contexts
    }
  };

  return (
    <div
      ref={drawerRef}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-drawer-title"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="quote-drawer-title" className="text-lg font-bold text-slate-900">
              Cotización WhatsApp
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Tipo de cambio vigente: S/ {tc.toFixed(3)} · Precios incluyen IGV
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label="Cerrar cotizador"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {items.length === 0 ? (
            <div className="text-center py-10 px-4 border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">
                Su lista de cotización está vacía.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {productosSugeridos.length > 0
                  ? 'Agregue electrobombas o kits desde el catálogo o revise las recomendaciones según su cotización previa.'
                  : 'Agregue electrobombas, kits o accesorios desde el catálogo para armar su proforma.'}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map(({ producto, cantidad }) => {
                  const subUsd = producto.precio_usd * cantidad;
                  const subPen = subUsd * tc;
                  return (
                    <div
                      key={producto.sku}
                      className="flex items-start justify-between gap-3 p-3.5 border border-slate-200 rounded-lg"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-mono text-slate-500">{producto.sku}</div>
                        <div className="text-sm font-semibold text-slate-900 leading-snug">
                          {producto.nombre}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                          {formatPenRaw(subPen)} · {formatUsd(subUsd)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(producto.sku, -1)}
                          className="w-8 h-8 flex items-center justify-center rounded border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          aria-label="Disminuir cantidad"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-mono tabular-nums font-semibold">
                          {cantidad}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(producto.sku, 1)}
                          className="w-8 h-8 flex items-center justify-center rounded border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          aria-label="Aumentar cantidad"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(producto.sku)}
                          className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer ml-1"
                          aria-label="Quitar ítem"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Suggested Complementary Products based strictly on active or previous quote */}
          {productosSugeridos.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                    {items.length > 0
                      ? 'Accesorios y equipos compatibles'
                      : 'Recomendados según tu cotización previa'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {items.length > 0
                      ? 'Complementos compatibles con los equipos de tu cotización'
                      : 'Accesorios y equipos compatibles con los productos cotizados anteriormente'}
                  </p>
                </div>
                {items.length === 0 && prevQuoteSkus.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearPrevHistory}
                    className="text-[11px] font-medium text-slate-400 hover:text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ocultar
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {productosSugeridos.map((sug) => (
                  <div
                    key={sug.sku}
                    className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-slate-200 bg-white">
                        <PumpIllustration
                          categoria={sug.categoria}
                          marca={sug.marca}
                          esKit={sug.es_kit}
                          imagenUrl={sug.imagen_url}
                          alt={sug.nombre}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {sug.marca} · {sug.sku}
                        </div>
                        <div className="text-xs font-semibold text-slate-900 leading-snug line-clamp-1">
                          {sug.nombre}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-700 mt-0.5">
                          {formatPen(sug.precio_usd, tc)} · {formatUsd(sug.precio_usd)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToCart(sug)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {items.length > 0 && (
            <>
              {/* Customer Billing & Dispatch Details */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Datos para Comprobante y Despacho (Opcional)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    placeholder="Razón Social o Nombre"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <input
                    type="text"
                    value={documento}
                    onChange={(e) => setDocumento(e.target.value)}
                    placeholder="RUC (11 dígitos) o DNI"
                    className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex rounded-lg border border-slate-200 p-1 bg-slate-50">
                    {(['Factura', 'Boleta'] as const).map((tipo) => (
                      <button
                        key={tipo}
                        type="button"
                        onClick={() => setComprobante(tipo)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          comprobante === tipo
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tipo}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={destino}
                    onChange={(e) => setDestino(e.target.value)}
                    placeholder="Distrito Lima o Agencia Provincia"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              {/* Live WhatsApp Payload Preview */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-600">
                    Vista previa del mensaje WhatsApp
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
                  </button>
                </div>
                <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto">
                  {whatsappText}
                </pre>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-600">Total Estimado (Inc. IGV)</span>
              <div className="text-right">
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {formatPenRaw(totalPen)}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  {formatUsd(totalUsd)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClearCart}
                className="px-4 py-3 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-white cursor-pointer"
              >
                Vaciar
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors min-h-[48px]"
              >
                <span>Enviar Cotización por WhatsApp</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
