import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bot,
  Filter,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { BlogPost } from '../types/erp.ts';
import { BlogCoverVisual } from './BlogArticlePage.tsx';

interface BlogCatalogPageProps {
  posts: BlogPost[];
  onSelectPost: (post: BlogPost) => void;
  onBackHome: () => void;
  onOpenAdvisor: (prefillPrompt?: string) => void;
}

type BlogSortMode = 'recientes' | 'relevantes';
type BlogViewMode = 'cuadricula' | 'lista';
type DuracionFilter = 'TODAS' | 'CORTA' | 'MEDIA';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseMinutes(tiempo: string): number {
  const match = tiempo.match(/\d+/);
  return match ? Number(match[0]) : 3;
}

function getRelevanceScore(post: BlogPost, query: string): number {
  let score = 0;
  if (post.destacado) score += 50;
  score += (post.productos_relacionados?.length ?? 0) * 10;
  score += Math.min(20, post.contenido.length * 4);

  if (query.trim()) {
    const q = normalizeText(query.trim());
    if (normalizeText(post.titulo).includes(q)) score += 35;
    if (normalizeText(post.categoria).includes(q)) score += 15;
    if (normalizeText(post.resumen).includes(q)) score += 15;
  }
  return score;
}

export function BlogCatalogPage({
  posts,
  onSelectPost,
  onBackHome,
  onOpenAdvisor,
}: BlogCatalogPageProps) {
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<BlogSortMode>('recientes');
  const [viewMode, setViewMode] = useState<BlogViewMode>('cuadricula');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Active applied filters
  const [categoria, setCategoria] = useState<string>('TODAS');
  const [soloDestacados, setSoloDestacados] = useState(false);
  const [duracion, setDuracion] = useState<DuracionFilter>('TODAS');

  // Draft filters edited in sidebar and committed on "Aplicar"
  const [draftCategoria, setDraftCategoria] = useState<string>('TODAS');
  const [draftSoloDestacados, setDraftSoloDestacados] = useState(false);
  const [draftDuracion, setDraftDuracion] = useState<DuracionFilter>('TODAS');

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    let destacados = 0;
    for (const post of posts) {
      if (post.categoria) {
        map.set(post.categoria, (map.get(post.categoria) ?? 0) + 1);
      }
      if (post.destacado) destacados += 1;
    }
    return {
      categories: Array.from(map.entries()),
      destacados,
    };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = normalizeText(search.trim());
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    const matched = posts.filter((post) => {
      if (soloDestacados && !post.destacado) return false;
      if (categoria !== 'TODAS' && post.categoria !== categoria) return false;

      if (duracion !== 'TODAS') {
        const mins = parseMinutes(post.tiempo_lectura);
        if (duracion === 'CORTA' && mins > 3) return false;
        if (duracion === 'MEDIA' && mins < 4) return false;
      }

      if (terms.length > 0) {
        const hay = normalizeText(
          `${post.titulo} ${post.categoria} ${post.resumen} ${post.autor} ${post.contenido.join(' ')}`
        );
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    const sorted = [...matched];
    if (sortMode === 'recientes') {
      sorted.sort((a, b) => b.fecha_publicacion.localeCompare(a.fecha_publicacion));
    } else {
      sorted.sort((a, b) => {
        const diff = getRelevanceScore(b, search) - getRelevanceScore(a, search);
        if (diff !== 0) return diff;
        return b.fecha_publicacion.localeCompare(a.fecha_publicacion);
      });
    }
    return sorted;
  }, [posts, soloDestacados, categoria, duracion, search, sortMode]);

  const handleApplyFilters = () => {
    setCategoria(draftCategoria);
    setSoloDestacados(draftSoloDestacados);
    setDuracion(draftDuracion);
    setMobileFiltersOpen(false);
  };

  const handleClearAllFilters = () => {
    setSearch('');
    setCategoria('TODAS');
    setSoloDestacados(false);
    setDuracion('TODAS');
    setDraftCategoria('TODAS');
    setDraftSoloDestacados(false);
    setDraftDuracion('TODAS');
    setMobileFiltersOpen(false);
  };

  const activeFacetCount =
    (categoria !== 'TODAS' ? 1 : 0) +
    (soloDestacados ? 1 : 0) +
    (duracion !== 'TODAS' ? 1 : 0);

  const hasFilters = Boolean(search.trim()) || activeFacetCount > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20 md:pb-12 space-y-5 sm:space-y-6">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-slate-200">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 hover:text-sky-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a portada</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Inicio</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-slate-800">Blog Técnico</span>
        </div>
      </div>

      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-sky-700 mb-0.5 sm:mb-1">
            Centro de conocimiento hidráulico · Sergel Perú
          </p>
          <h1 className="text-xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Blog Técnico y Guías de Bombeo
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1 font-mono tabular-nums">
            {filteredPosts.length} de {posts.length} publicaciones · Orden:{' '}
            {sortMode === 'recientes' ? 'Más recientes' : 'Más relevantes'}
          </p>
        </div>

        {/* Search + Mobile Filter Trigger + Sort + Grid/List Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar artículo o tema..."
              aria-label="Buscar artículos del blog"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[40px]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              aria-expanded={mobileFiltersOpen}
              className={`lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer ${
                mobileFiltersOpen || activeFacetCount > 0
                  ? 'bg-sky-50 border-sky-200 text-sky-900'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filtros{activeFacetCount > 0 ? ` (${activeFacetCount})` : ''}</span>
            </button>

            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 min-h-[40px] flex-1 sm:flex-initial">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as BlogSortMode)}
                aria-label="Clasificar artículos"
                className="w-full py-1.5 text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="recientes">Recientes</option>
                <option value="relevantes">Más relevantes</option>
              </select>
            </div>

            {/* Grid / List View Switcher */}
            <div
              className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0"
              role="group"
              aria-label="Tipo de vista del blog"
            >
              <button
                type="button"
                onClick={() => setViewMode('cuadricula')}
                aria-pressed={viewMode === 'cuadricula'}
                title="Vista en cuadrícula"
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'cuadricula'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cuadrícula</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                aria-pressed={viewMode === 'lista'}
                title="Vista en lista"
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'lista'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lista</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Active Filter Summary */}
      {hasFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-sky-700" />
            <span className="font-semibold">Filtros:</span>
            {search.trim() && <span>“{search.trim()}” ·</span>}
            {soloDestacados && <span>Solo relevantes ·</span>}
            {categoria !== 'TODAS' && <span>{categoria} ·</span>}
            {duracion !== 'TODAS' && (
              <span>{duracion === 'CORTA' ? 'Hasta 3 min' : '4+ min'}</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex items-center gap-1 font-semibold text-sky-800 hover:text-sky-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Limpiar</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Blog Facet Sidebar (Category grouping + Relevantes + Duración + Aplicar button) */}
        <aside
          className={`lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-5 lg:sticky lg:top-24 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Filtros de guías</h2>
            {hasFilters && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                Restablecer
              </button>
            )}
          </div>

          <div className="pb-4 border-b border-slate-100">
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setDraftSoloDestacados(false)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  !draftSoloDestacados ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setDraftSoloDestacados(true)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  draftSoloDestacados ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Relevantes ({categoryCounts.destacados})
              </button>
            </div>
          </div>

          {/* Categoría / Tema (Presurización, Mantenimiento, etc.) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Tema / Categoría
            </label>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setDraftCategoria('TODAS')}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm flex items-center justify-between cursor-pointer ${
                  draftCategoria === 'TODAS'
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>Todas las categorías</span>
                <span className="font-mono text-xs opacity-80">{posts.length}</span>
              </button>
              {categoryCounts.categories.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDraftCategoria(cat)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs sm:text-sm flex items-center justify-between cursor-pointer ${
                    draftCategoria === cat
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="font-mono text-xs opacity-80">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tiempo de lectura */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Tiempo de lectura
            </label>
            <select
              value={draftDuracion}
              onChange={(e) => setDraftDuracion(e.target.value as DuracionFilter)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="TODAS">Cualquier duración</option>
              <option value="CORTA">Lectura rápida (hasta 3 min)</option>
              <option value="MEDIA">Guía detallada (4+ min)</option>
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleApplyFilters}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors min-h-[42px] cursor-pointer"
            >
              Aplicar
            </button>
          </div>
        </aside>

        {/* Blog Results: Grid or Compact Horizontal List View */}
        <div className="lg:col-span-9">
          {filteredPosts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                No encontramos artículos con los criterios seleccionados.
              </p>
              <p className="text-sm text-slate-500">
                Restablece los filtros o consulta tu duda hidráulica directamente con nuestro Asesor IA.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    Ver todos los artículos
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onOpenAdvisor(
                      search.trim()
                        ? `Tengo una consulta técnica sobre: ${search.trim()}`
                        : 'Tengo una duda sobre bombas de agua'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>Consultar al Asesor IA</span>
                </button>
              </div>
            </div>
          ) : viewMode === 'cuadricula' ? (
            /* Grid View */
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="w-full block text-left cursor-pointer"
                    >
                      <BlogCoverVisual
                        post={post}
                        className="aspect-[16/10] sm:aspect-[4/3] border-b border-slate-100"
                      />
                    </button>

                    <div className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-semibold text-sky-800">{post.categoria}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.tiempo_lectura}</span>
                        {post.destacado && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700">Relevante</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPost(post)}
                        className="text-left mt-2 block cursor-pointer"
                      >
                        <h2 className="text-base font-bold text-slate-900 leading-snug hover:text-sky-700 transition-colors line-clamp-2">
                          {post.titulo}
                        </h2>
                      </button>

                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2 sm:line-clamp-3">
                        {post.resumen}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {post.fecha_publicacion}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Leer artículo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            /* True Compact Horizontal List View on Mobile + Desktop */
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="p-3 sm:p-5 flex items-start sm:items-center gap-3 sm:gap-5 hover:bg-slate-50/70 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="w-24 h-20 sm:w-36 sm:h-28 shrink-0 rounded-lg overflow-hidden border border-slate-200 cursor-pointer"
                  >
                    <BlogCoverVisual post={post} className="w-full h-full" />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500">
                      <span className="font-semibold text-sky-800">{post.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.tiempo_lectura}</span>
                      <span className="hidden sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span className="hidden sm:inline font-mono tabular-nums">
                        {post.fecha_publicacion}
                      </span>
                      {post.destacado && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-700">Relevante</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="text-left block cursor-pointer"
                    >
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug hover:text-sky-700 transition-colors line-clamp-2">
                        {post.titulo}
                      </h2>
                    </button>

                    <p className="hidden sm:block text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {post.resumen}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs text-slate-500 truncate">
                        {post.autor}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectPost(post)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Leer</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
