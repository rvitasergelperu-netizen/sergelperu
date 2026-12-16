import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  ExternalLink,
  ShoppingBag,
} from 'lucide-react';
import { formatPen, formatUsd } from '../services/apiDatos.ts';
import type { BlogPost, Producto } from '../types/erp.ts';
import { PumpIllustration } from './PumpIllustration.tsx';

interface BlogCoverVisualProps {
  post: BlogPost;
  className?: string;
}

export function BlogCoverVisual({ post, className = 'aspect-video' }: BlogCoverVisualProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [post.imagen_url]);

  const safeImageUrl = (() => {
    const raw = String(post.imagen_url ?? '').trim();
    if (!raw) return '';
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  })();

  if (safeImageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={safeImageUrl}
          alt={post.titulo}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const catLower = post.categoria.toLowerCase();
  const isPresion = catLower.includes('presi');
  const isMant = catLower.includes('manten') || catLower.includes('pozo');

  return (
    <div
      className={`relative overflow-hidden bg-slate-900 text-slate-100 flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 640 360"
        className="w-full h-full"
        role="img"
        aria-label={`Esquema técnico: ${post.titulo}`}
      >
        <defs>
          <pattern id={`grid-${post.id}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1e293b" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="640" height="360" fill="#0f172a" />
        <rect width="640" height="360" fill={`url(#grid-${post.id})`} />

        {isPresion ? (
          <g stroke="#38bdf8" strokeWidth="2.5" fill="none">
            <rect x="140" y="95" width="90" height="170" rx="45" fill="#1e293b" />
            <line x1="140" y1="150" x2="230" y2="150" stroke="#0284c7" strokeDasharray="5 4" />
            <path d="M230 220 H340 V175 H450" />
            <rect x="345" y="135" width="75" height="60" rx="8" fill="#1e293b" />
            <circle cx="382" cy="110" r="18" fill="#0f172a" />
            <line x1="382" y1="110" x2="392" y2="100" stroke="#f59e0b" />
            <path d="M450 175 H525 M490 140 V210" stroke="#7dd3fc" />
            <circle cx="490" cy="175" r="7" fill="#38bdf8" />
          </g>
        ) : isMant ? (
          <g stroke="#38bdf8" strokeWidth="2.5" fill="none">
            <line x1="170" y1="70" x2="170" y2="295" stroke="#475569" strokeWidth="3" />
            <line x1="255" y1="70" x2="255" y2="295" stroke="#475569" strokeWidth="3" />
            <path d="M172 195 Q212 185 253 195 V293 H172 Z" fill="#0c4a6e" opacity="0.55" stroke="none" />
            <rect x="194" y="190" width="36" height="90" rx="5" fill="#1e293b" />
            <line x1="212" y1="90" x2="212" y2="190" stroke="#38bdf8" strokeWidth="3" />
            <path d="M212 90 H445 V165 H500" />
            <rect x="345" y="65" width="54" height="50" rx="6" fill="#1e293b" />
            <circle cx="372" cy="90" r="10" fill="#0284c7" />
          </g>
        ) : (
          <g stroke="#38bdf8" strokeWidth="2.5" fill="none">
            <rect x="115" y="230" width="90" height="55" rx="4" fill="#1e293b" />
            <path d="M205 262 H285 V155 H415 V95 H505" />
            <rect x="440" y="70" width="85" height="65" rx="6" fill="#1e293b" />
            <circle cx="285" cy="240" r="24" fill="#1e293b" />
            <circle cx="285" cy="240" r="9" fill="#0284c7" />
            <line x1="245" y1="262" x2="245" y2="110" stroke="#64748b" strokeDasharray="4 4" />
            <line x1="238" y1="110" x2="252" y2="110" stroke="#f59e0b" />
            <line x1="238" y1="262" x2="252" y2="262" stroke="#f59e0b" />
          </g>
        )}

        <g fontFamily="JetBrains Mono, monospace" fontSize="11" fill="#94a3b8">
          <text x="32" y="38">
            SERGEL PERÚ · INGENIERÍA HIDRÁULICA
          </text>
          <text x="32" y="330" fill="#7dd3fc">
            {post.categoria.toUpperCase()}
          </text>
          <text x="608" y="330" textAnchor="end">
            {post.fecha_publicacion}
          </text>
        </g>
      </svg>
    </div>
  );
}

interface BlogArticlePageProps {
  post: BlogPost;
  allPosts: BlogPost[];
  productos: Producto[];
  tipoCambio: number;
  whatsappVentas: string;
  onBackToBlog: () => void;
  onOpenCatalogPage: () => void;
  onSelectPost: (post: BlogPost) => void;
  onSelectSku: (sku: string) => void;
  onAddToCart: (producto: Producto) => void;
  onOpenAdvisor: (prefillPrompt?: string) => void;
}

export function BlogArticlePage({
  post,
  allPosts,
  productos,
  tipoCambio,
  whatsappVentas,
  onBackToBlog,
  onOpenCatalogPage,
  onSelectPost,
  onSelectSku,
  onAddToCart,
  onOpenAdvisor,
}: BlogArticlePageProps) {
  const suggestedProducts = useMemo(() => {
    const explicit = (post.productos_relacionados ?? [])
      .map((sku) => productos.find((p) => p.sku === sku))
      .filter((p): p is Producto => Boolean(p));

    if (explicit.length >= 3) return explicit.slice(0, 3);

    const existingSkus = new Set(explicit.map((p) => p.sku));
    const catLower = post.categoria.toLowerCase();
    const fallbackMatches = productos.filter((p) => {
      if (existingSkus.has(p.sku)) return false;
      if (catLower.includes('presi')) return p.categoria === 'Presión Constante';
      if (catLower.includes('manten') || catLower.includes('pozo')) {
        return p.categoria === 'Sumergibles' || p.categoria === 'Accesorios';
      }
      return p.categoria === 'Centrífugas' || p.categoria === 'Periféricas';
    });

    return [...explicit, ...fallbackMatches, ...productos.filter((p) => !existingSkus.has(p.sku))]
      .filter((p, idx, arr) => arr.findIndex((item) => item.sku === p.sku) === idx)
      .slice(0, 3);
  }, [post, productos]);

  const suggestedPosts = useMemo(
    () => allPosts.filter((b) => b.id !== post.id).slice(0, 3),
    [allPosts, post.id]
  );

  const whatsappArticleUrl = `https://wa.me/${whatsappVentas}?text=${encodeURIComponent(
    `¡Hola SERGEL PERÚ! Leí el artículo "${post.titulo}" y deseo cotizar un equipo adecuado para mi proyecto.`
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      {/* Top Breadcrumb / Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <button
          type="button"
          onClick={onBackToBlog}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-sky-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Blog Técnico</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Blog Técnico</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-slate-700">{post.categoria}</span>
        </div>
      </div>

      {/* Main Article + Sticky Quote Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <article className="lg:col-span-8 space-y-6">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-sky-800">{post.categoria}</span>
              <span aria-hidden="true">·</span>
              <span>{post.tiempo_lectura}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{post.fecha_publicacion}</span>
              <span aria-hidden="true">·</span>
              <span>{post.autor}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance leading-tight">
              {post.titulo}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
              {post.resumen}
            </p>
          </header>

          <BlogCoverVisual
            post={post}
            className="aspect-video rounded-xl border border-slate-200"
          />

          <div className="space-y-5 text-base text-slate-700 leading-relaxed max-w-[68ch]">
            {post.contenido.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          {/* Inline Project Quote & AI Advisor Conversion Block */}
          <div className="mt-8 bg-slate-900 text-white rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-medium text-sky-400">Asesoría hidráulica inmediata</p>
              <h2 className="text-xl font-bold text-white leading-snug">
                ¿Quieres saber qué modelo del catálogo se ajusta a tu instalación?
              </h2>
              <p className="text-sm text-slate-300">
                Pregunta a nuestro Asesor Virtual con IA sobre pisos, altura o voltaje, o solicita una
                proforma formal por WhatsApp.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenAdvisor(
                    `Leí el artículo "${post.titulo}". ¿Qué bomba de tu catálogo me recomiendas según este tema?`
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-sky-600 text-white text-xs font-semibold rounded-lg hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Preguntar al Asesor IA</span>
              </button>
              <a
                href={whatsappArticleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Cotizar por WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </article>

        {/* Right Sidebar: Suggested Products & Quick Quote Options */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Equipos Sugeridos del Catálogo
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Precios actualizados con T.C. S/ {tipoCambio.toFixed(3)} (incluyen IGV)
              </p>
            </div>

            <div className="space-y-4">
              {suggestedProducts.map((prod) => {
                const agotado = prod.stock_actual === 0 && prod.estado_stock === 'AGOTADO';
                return (
                  <div
                    key={prod.sku}
                    className="border border-slate-200 rounded-lg p-3.5 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex gap-3 items-start">
                      <button
                        type="button"
                        onClick={() => onSelectSku(prod.sku)}
                        className="w-20 h-16 shrink-0 rounded-md overflow-hidden border border-slate-200 bg-white cursor-pointer"
                      >
                        <PumpIllustration
                          categoria={prod.categoria}
                          marca={prod.marca}
                          esKit={prod.es_kit}
                          imagenUrl={prod.imagen_url}
                          alt={prod.nombre}
                          className="w-full h-full"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-slate-500 font-mono">
                          {prod.marca} · {prod.sku}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectSku(prod.sku)}
                          className="text-left text-xs font-semibold text-slate-900 hover:text-sky-700 leading-snug line-clamp-2 cursor-pointer"
                        >
                          {prod.nombre}
                        </button>
                        <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                          <span className="text-sm font-bold text-slate-900">
                            {formatPen(prod.precio_usd, tipoCambio)}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatUsd(prod.precio_usd)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSku(prod.sku)}
                        className="px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Ver ficha
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddToCart(prod)}
                        disabled={agotado}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{agotado ? 'Agotado' : 'Cotizar'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">¿Cotización por volumen o licitación?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Emitimos Factura Electrónica y despachamos el mismo día en Lima Metropolitana o vía
              agencias Shalom / Marvisur a provincia.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <a
                href={whatsappArticleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors"
              >
                <span>Solicitar proforma por WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={onOpenCatalogPage}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Explorar catálogo completo
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Suggested Other Blog Articles */}
      {suggestedPosts.length > 0 && (
        <section className="pt-8 border-t border-slate-200 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-sky-700">Sigue aprendiendo</p>
              <h2 className="text-2xl font-bold text-slate-900">
                Otros artículos técnicos sugeridos
              </h2>
            </div>
            <button
              type="button"
              onClick={onBackToBlog}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer self-start sm:self-auto"
            >
              Ver todas las guías →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {suggestedPosts.map((other) => (
              <article
                key={other.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectPost(other)}
                    className="w-full block text-left cursor-pointer"
                  >
                    <BlogCoverVisual
                      post={other}
                      className="aspect-[4/3] border-b border-slate-100"
                    />
                  </button>
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-semibold text-sky-800">{other.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <span>{other.tiempo_lectura}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPost(other)}
                      className="text-left mt-2 block cursor-pointer"
                    >
                      <h3 className="text-base font-bold text-slate-900 leading-snug hover:text-sky-700 transition-colors">
                        {other.titulo}
                      </h3>
                    </button>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {other.resumen}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {other.fecha_publicacion}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPost(other)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Leer artículo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
