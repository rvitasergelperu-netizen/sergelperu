import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Compass,
  Package,
  Search,
  X,
} from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap.ts';
import { formatPen } from '../services/apiDatos.ts';
import type { BlogPost, ContenidoWeb, Producto } from '../types/erp.ts';

interface NavbarSearchProps {
  productos: Producto[];
  blogPosts: BlogPost[];
  contenidoWeb: ContenidoWeb;
  tipoCambio: number;
  onSelectSku: (sku: string) => void;
  onSelectPost: (post: BlogPost) => void;
  onSearchCatalog: (query: string, onlyKits?: boolean) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdvisor: (prefillPrompt?: string) => void;
}

interface PageTopic {
  id: string;
  titulo: string;
  subtitulo: string;
  keywords: string;
  action: () => void;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function NavbarSearch({
  productos,
  blogPosts,
  contenidoWeb,
  tipoCambio,
  onSelectSku,
  onSelectPost,
  onSearchCatalog,
  onNavigateSection,
  onOpenAdvisor,
}: NavbarSearchProps) {
  const [query, setQuery] = useState('');
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(mobileOpen, mobileDialogRef, () => setMobileOpen(false));

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        desktopContainerRef.current &&
        !desktopContainerRef.current.contains(e.target as Node)
      ) {
        setDesktopOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const pageTopics: PageTopic[] = useMemo(
    () => [
      {
        id: 'topic-asistente',
        titulo: 'Asistente técnico "¿Qué bomba necesito?"',
        subtitulo: 'Calcula tu bomba según aplicación, pisos y voltaje (220V / 380V)',
        keywords: 'asistente wizard pisos altura calculo seleccionar elegir recomendacion',
        action: () => onNavigateSection('asistente'),
      },
      {
        id: 'topic-kits',
        titulo: 'Kits Hidroneumáticos y Presión Constante',
        subtitulo: 'Sistemas paquetes listos para instalar con tanque o variador',
        keywords: 'kit kits hidroneumatico presion constante tanque variador edificio ducha',
        action: () => onSearchCatalog('', true),
      },
      {
        id: 'topic-pagos',
        titulo: 'Facturación SUNAT, RUC y Cuentas Bancarias',
        subtitulo: `${contenidoWeb.razon_social} · RUC ${contenidoWeb.ruc} · ${contenidoWeb.bancos_texto}`,
        keywords: 'factura boleta sunat ruc igv pago banco bcp bbva interbank yape plin credito',
        action: () => onNavigateSection('confianza'),
      },
      {
        id: 'topic-garantia',
        titulo: 'Garantía de Fábrica y Almacén / Envíos a Provincia',
        subtitulo: `${contenidoWeb.direccion_almacen} · Envío nacional`,
        keywords: 'garantia taller repuestos envio provincia shalom marvisur almacen direccion lima',
        action: () => onNavigateSection('confianza'),
      },
    ],
    [contenidoWeb, onNavigateSection, onSearchCatalog]
  );

  const results = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) {
      return {
        productos: [] as Producto[],
        blogs: [] as BlogPost[],
        topics: pageTopics.slice(0, 3),
      };
    }

    const terms = q.split(/\s+/).filter(Boolean);

    const matchedProducts = productos
      .filter((p) => {
        const haystack = normalizeText(
          [
            p.nombre,
            p.sku,
            p.marca,
            p.categoria,
            p.voltaje,
            p.descripcion,
            p.aplicaciones.join(' '),
            p.potencia_hp ? `${p.potencia_hp} hp` : '',
            p.es_kit ? 'kit paquete hidroneumatico' : '',
            ...(p.incluye_kit ?? []),
          ].join(' ')
        );
        return terms.every((t) => haystack.includes(t));
      })
      .slice(0, 5);

    const matchedBlogs = blogPosts
      .filter((b) => {
        const haystack = normalizeText(
          `${b.titulo} ${b.categoria} ${b.resumen} ${b.contenido.join(' ')}`
        );
        return terms.every((t) => haystack.includes(t));
      })
      .slice(0, 3);

    const matchedTopics = pageTopics
      .filter((t) => {
        const haystack = normalizeText(`${t.titulo} ${t.subtitulo} ${t.keywords}`);
        return terms.some((term) => haystack.includes(term));
      })
      .slice(0, 3);

    return {
      productos: matchedProducts,
      blogs: matchedBlogs,
      topics: matchedTopics,
    };
  }, [query, productos, blogPosts, pageTopics]);

  const closeAll = () => {
    setDesktopOpen(false);
    setMobileOpen(false);
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    onSearchCatalog(trimmed);
    closeAll();
  };

  const renderResultsList = () => {
    const trimmed = query.trim();
    const hasAnyMatch =
      results.productos.length > 0 || results.blogs.length > 0 || results.topics.length > 0;

    return (
      <div className="divide-y divide-slate-100">
        {results.productos.length > 0 && (
          <div className="p-2.5 space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>Equipos del catálogo</span>
              {trimmed && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchCatalog(trimmed);
                    closeAll();
                  }}
                  className="text-sky-700 hover:text-sky-900 normal-case font-semibold cursor-pointer"
                >
                  Filtrar en catálogo →
                </button>
              )}
            </div>
            {results.productos.map((p) => (
              <button
                key={p.sku}
                type="button"
                onClick={() => {
                  onSelectSku(p.sku);
                  closeAll();
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Package className="w-4 h-4 text-sky-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {p.nombre}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {p.sku} · {p.marca} · {p.categoria}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums font-bold text-slate-900 shrink-0">
                  {formatPen(p.precio_usd, tipoCambio)}
                </span>
              </button>
            ))}
          </div>
        )}

        {results.blogs.length > 0 && (
          <div className="p-2.5 space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Guías del Blog Técnico
            </div>
            {results.blogs.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => {
                  onSelectPost(post);
                  closeAll();
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen className="w-4 h-4 text-sky-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {post.titulo}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {post.categoria} · {post.tiempo_lectura}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {results.topics.length > 0 && (
          <div className="p-2.5 space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              {trimmed ? 'Secciones y temas de la página' : 'Accesos rápidos'}
            </div>
            {results.topics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  topic.action();
                  closeAll();
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Compass className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {topic.titulo}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{topic.subtitulo}</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {trimmed && !hasAnyMatch && (
          <div className="p-4 text-center space-y-2">
            <p className="text-xs font-medium text-slate-700">
              No encontramos coincidencias exactas para “{trimmed}”.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchCatalog(trimmed);
                closeAll();
              }}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              Buscar en todo el catálogo →
            </button>
          </div>
        )}

        {trimmed && (
          <div className="p-2.5 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                onOpenAdvisor(trimmed);
                closeAll();
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Bot className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">Preguntar al Asesor IA sobre “{trimmed}”</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Inline Navbar Search */}
      <div ref={desktopContainerRef} className="relative hidden md:block w-52 lg:w-64 xl:w-72 shrink-0">
        <form onSubmit={handleSubmitSearch} className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onFocus={() => setDesktopOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDesktopOpen(true);
            }}
            placeholder="Buscar bomba, SKU o tema..."
            aria-label="Buscar bombas del catálogo o temas de la página"
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {desktopOpen && (
          <div className="absolute right-0 mt-2 w-[26rem] max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-50 max-h-[75vh] overflow-y-auto">
            {renderResultsList()}
          </div>
        )}
      </div>

      {/* Mobile Compact Search Trigger inside Single-Row Header */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir buscador"
        className="md:hidden inline-flex items-center justify-center p-2 text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 min-w-[40px] min-h-[40px] shrink-0 cursor-pointer"
      >
        <Search className="w-4 h-4" />
      </button>

      {/* Mobile Full-Width Search Modal */}
      {mobileOpen && (
        <div
          ref={mobileDialogRef}
          tabIndex={-1}
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex flex-col focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="Buscador del sitio"
        >
          <div className="bg-white border-b border-slate-200 p-3 flex items-center gap-2">
            <form onSubmit={handleSubmitSearch} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                data-autofocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar bomba, marca, SKU o tema..."
                className="w-full pl-9 pr-8 py-2.5 text-sm bg-slate-100 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
          <div className="bg-white flex-1 overflow-y-auto">{renderResultsList()}</div>
        </div>
      )}
    </>
  );
}
