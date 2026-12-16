import { useRef } from 'react';
import { ExternalLink, FileDown, PlayCircle, Plus, ShoppingBag, X } from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap.ts';
import { formatPen, formatUsd } from '../services/apiDatos.ts';
import type { Producto } from '../types/erp.ts';
import { HydraulicCurveChart, PumpIllustration } from './PumpIllustration.tsx';

interface ProductDetailModalProps {
  producto: Producto | null;
  allProductos: Producto[];
  tipoCambio: number;
  onClose: () => void;
  onAddToCart: (producto: Producto) => void;
  onSelectProducto: (producto: Producto) => void;
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\//g, '&#x2F;');
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function ProductDetailModal({
  producto,
  allProductos,
  tipoCambio,
  onClose,
  onAddToCart,
  onSelectProducto,
}: ProductDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(Boolean(producto), dialogRef, onClose);

  if (!producto) return null;

  const accesorios = (producto.accesorios_recomendados ?? [])
    .map((sku) => allProductos.find((p) => p.sku === sku))
    .filter((p): p is Producto => Boolean(p));

  const safeVideoUrl = getSafeExternalUrl(producto.video_url);

  const handleDownloadTechnicalSheet = () => {
    const potenciaText = producto.potencia_hp
      ? `${producto.potencia_hp} HP (${(producto.potencia_hp * 0.746).toFixed(2)} kW)`
      : 'No aplica';
    const caudalText = producto.caudal_max
      ? `${producto.caudal_max} L/min (${(producto.caudal_max * 0.06).toFixed(1)} m³/h)`
      : 'No aplica';
    const alturaText = producto.altura_max ? `${producto.altura_max} m` : 'No aplica';
    const precioText = `${formatUsd(producto.precio_usd)} / ${formatPen(producto.precio_usd, tipoCambio)} (T.C. S/ ${tipoCambio.toFixed(3)})`;
    const safeSkuFilename = producto.sku.replace(/[^a-zA-Z0-9_-]/g, '_') || 'EQUIPO';

    let curveSvgBlock = '';
    if (producto.caudal_max && producto.altura_max) {
      const qMax = producto.caudal_max;
      const hMax = producto.altura_max;
      const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
        const q = Math.round(qMax * t);
        const h = +(hMax * (1 - 0.72 * t * t)).toFixed(1);
        const x = 44 + t * 400;
        const y = 165 - (h / hMax) * 130;
        return { q, h, x, y };
      });
      const pathD = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      const gridLines = [0.25, 0.5, 0.75, 1]
        .map((g) => {
          const gy = (165 - g * 130).toFixed(1);
          return `<line x1="44" y1="${gy}" x2="454" y2="${gy}" stroke="#e2e8f0" stroke-dasharray="3 3"/><text x="38" y="${Number(gy) + 3}" text-anchor="end" font-size="10" fill="#64748b">${Math.round(hMax * g)}m</text>`;
        })
        .join('');
      const dots = pts
        .map(
          (p) =>
            `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="#ffffff" stroke="#0369a1" stroke-width="2"/><text x="${p.x.toFixed(1)}" y="182" text-anchor="middle" font-size="10" fill="#64748b">${p.q}</text>`
        )
        .join('');

      curveSvgBlock = `
  <div class="curve-box">
    <div class="curve-header"><strong>Curva de Rendimiento Hidráulico (H vs Q)</strong><span>Máx: ${escapeHtml(hMax)} m · ${escapeHtml(qMax)} L/min</span></div>
    <svg viewBox="0 0 490 198" width="100%" height="180" xmlns="http://www.w3.org/2000/svg">
      <line x1="44" y1="22" x2="44" y2="165" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="44" y1="165" x2="454" y2="165" stroke="#94a3b8" stroke-width="1.2"/>
      ${gridLines}
      <path d="${pathD}" fill="none" stroke="#0369a1" stroke-width="2.5" stroke-linecap="round"/>
      ${dots}
      <text x="454" y="194" text-anchor="end" font-size="10" fill="#475569">Caudal (L/min)</text>
    </svg>
  </div>`;
    }

    const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
<title>Ficha Técnica ${escapeHtml(producto.sku)} - Sergel Perú</title>
<style>
  body { font-family: Arial, sans-serif; padding: 36px; color: #0f172a; max-width: 780px; margin: auto; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { color: #475569; font-size: 13px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-size: 13px; }
  th { background: #f1f5f9; width: 40%; }
  .curve-box { margin-top: 20px; padding: 14px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; }
  .curve-header { display: flex; justify-content: space-between; font-size: 12px; color: #334155; margin-bottom: 8px; }
  .footer { margin-top: 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  @media print { body { padding: 12px; } }
</style></head>
<body>
  <div><strong>SERGEL PERÚ S.A.C.</strong> · RUC 20608491235 · sergelperu.com</div>
  <hr style="margin: 12px 0 20px;" />
  <h1>${escapeHtml(producto.nombre)}</h1>
  <div class="meta">SKU: ${escapeHtml(producto.sku)} · Marca: ${escapeHtml(producto.marca)} · Categoría: ${escapeHtml(producto.categoria)}</div>
  <p>${escapeHtml(producto.descripcion)}</p>
  <table>
    <tr><th>Potencia Nominal</th><td>${escapeHtml(potenciaText)}</td></tr>
    <tr><th>Suministro Eléctrico</th><td>${escapeHtml(producto.voltaje)}</td></tr>
    <tr><th>Caudal Máximo</th><td>${escapeHtml(caudalText)}</td></tr>
    <tr><th>Altura Dinámica Máxima</th><td>${escapeHtml(alturaText)}</td></tr>
    <tr><th>Succión x Descarga</th><td>${escapeHtml(producto.succion_descarga ?? 'N/D')}</td></tr>
    <tr><th>Amperaje</th><td>${escapeHtml(producto.amperaje ?? 'N/D')}</td></tr>
    <tr><th>Impulsor / Construcción</th><td>${escapeHtml(producto.tipo_impulsor ?? 'N/D')}</td></tr>
    <tr><th>Precio Referencial (Inc. IGV)</th><td>${escapeHtml(precioText)}</td></tr>
  </table>
  ${curveSvgBlock}
  <div class="footer">Garantía de fábrica de 12 a 24 meses. Emisión de Factura y Boleta Electrónica SUNAT. Despachos en Lima Metropolitana y agencias a provincia. (Sugerencia: use Imprimir → Guardar como PDF en su navegador).</div>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ficha-Tecnica-${safeSkuFilename}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
            <span>SKU: {producto.sku}</span>
            <span aria-hidden="true">·</span>
            <span>{producto.marca}</span>
            <span aria-hidden="true">·</span>
            <span>{producto.categoria}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Cerrar ficha técnica"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left column: visual & hydraulic curve */}
          <div className="lg:col-span-5 space-y-4">
            <PumpIllustration
              categoria={producto.categoria}
              marca={producto.marca}
              esKit={producto.es_kit}
              imagenUrl={producto.imagen_url}
              alt={producto.nombre}
              className="h-56 rounded-lg border border-slate-200"
            />
            {safeVideoUrl && (
              <a
                href={safeVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-between px-4 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-sky-400" />
                  <span>Ver video demostrativo del equipo</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
            )}
            <HydraulicCurveChart
              caudalMax={producto.caudal_max}
              alturaMax={producto.altura_max}
              marca={producto.marca}
            />
            <button
              type="button"
              onClick={handleDownloadTechnicalSheet}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>Descargar Ficha Técnica ({producto.sku})</span>
            </button>
          </div>

          {/* Right column: specs & contiguous purchase module */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div>
              <h2 id="pdp-title" className="text-2xl font-bold text-slate-900">
                {producto.nombre}
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{producto.descripcion}</p>

              {/* Price & Availability block */}
              <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">Precio unitario referencial (Inc. IGV)</div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      {formatPen(producto.precio_usd, tipoCambio)}
                    </span>
                    <span className="text-sm font-mono tabular-nums text-slate-500">
                      / {formatUsd(producto.precio_usd)}
                    </span>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-xs text-slate-500">Disponibilidad</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      producto.stock_actual > 0
                        ? 'text-emerald-700'
                        : producto.estado_stock === 'A_PEDIDO'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {producto.stock_actual > 0
                      ? `Stock Inmediato (${producto.stock_actual} un.)`
                      : producto.estado_stock === 'A_PEDIDO'
                        ? 'Sobre Pedido (48h Lima)'
                        : 'Agotado temporalmente'}
                  </div>
                </div>
              </div>

              {/* Technical Specs Table */}
              <div className="mt-5">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Especificaciones Hidráulicas y Eléctricas
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm border-t border-slate-200 pt-3">
                  <div>
                    <dt className="text-xs text-slate-500">Potencia</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {producto.potencia_hp
                        ? `${producto.potencia_hp} HP (${(producto.potencia_hp * 0.746).toFixed(2)} kW)`
                        : 'No aplica'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Voltaje</dt>
                    <dd className="font-medium text-slate-900">{producto.voltaje}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Caudal Máximo</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {producto.caudal_max
                        ? `${producto.caudal_max} L/min (${(producto.caudal_max * 0.06).toFixed(1)} m³/h)`
                        : 'No aplica'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Altura Dinámica Máx.</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {producto.altura_max ? `${producto.altura_max} metros` : 'No aplica'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Succión x Descarga</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {producto.succion_descarga ?? 'N/D'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Amperaje / Impulsor</dt>
                    <dd className="font-medium text-slate-900">
                      {producto.amperaje} · {producto.tipo_impulsor}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Kit included items */}
              {producto.es_kit && producto.incluye_kit && producto.incluye_kit.length > 0 && (
                <div className="mt-5 p-4 bg-sky-50/60 border border-sky-200 rounded-lg">
                  <h3 className="text-xs font-semibold text-sky-900 mb-2">
                    Componentes incluidos en el sistema paquete:
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {producto.incluye_kit.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Cross-sell compatible accessories */}
              {accesorios.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                    Accesorios Compatibles Recomendados
                  </h3>
                  <div className="space-y-2">
                    {accesorios.map((acc) => (
                      <div
                        key={acc.sku}
                        className="flex items-center justify-between gap-3 p-2.5 border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProducto(acc)}
                          className="text-left min-w-0 cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {acc.nombre}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500">
                            {acc.sku} · {formatPen(acc.precio_usd, tipoCambio)} ({formatUsd(acc.precio_usd)})
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  onAddToCart(producto);
                  onClose();
                }}
                disabled={producto.stock_actual === 0 && producto.estado_stock === 'AGOTADO'}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-sky-700 text-white font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[48px] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Agregar a Cotización WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
