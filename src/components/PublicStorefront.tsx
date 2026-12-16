import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ExternalLink,
  Filter,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatPen, formatUsd } from '../services/apiDatos.ts';
import type {
  BlogPost,
  CategoriaBomba,
  ConfiguracionGlobal,
  ContenidoWeb,
  MarcaBomba,
  Producto,
  VoltajeBomba,
} from '../types/erp.ts';
import { BlogSection } from './BlogSection.tsx';
import type { CatalogPageInitialFilter } from './CatalogPage.tsx';
import { PumpIllustration } from './PumpIllustration.tsx';
import {
  matchesWizardCriteria,
  TechnicalWizard,
  type WizardCriteria,
} from './TechnicalWizard.tsx';

interface PublicStorefrontProps {
  productos: Producto[];
  blogPosts: BlogPost[];
  config: ConfiguracionGlobal;
  contenidoWeb: ContenidoWeb;
  onAddToCart: (producto: Producto) => void;
  onSelectSku: (sku: string | null) => void;
  onSelectPost: (post: BlogPost) => void;
  onOpenCatalogPage: (filter?: CatalogPageInitialFilter) => void;
  onOpenBlogPage: () => void;
  onOpenAdvisor: (prefillPrompt?: string) => void;
}

const CATEGORIAS: CategoriaBomba[] = [
  'Periféricas',
  'Centrífugas',
  'Sumergibles',
  'Presión Constante',
  'Motobombas',
  'Accesorios',
];

const MARCAS: MarcaBomba[] = ['Pedrollo', 'Hidrostal', 'Pentax', 'Leo', 'Grundfos'];

const VOLTAJES: VoltajeBomba[] = ['Monofásico 220V', 'Trifásico 220/380V', 'Combustión'];

const POTENCIAS = [
  { id: '0.5', label: 'Hasta 0.75 HP', check: (hp: number | null) => hp !== null && hp <= 0.75 },
  { id: '1.0', label: '1.0 HP', check: (hp: number | null) => hp === 1.0 },
  {
    id: '1.5',
    label: '1.5 a 2.0 HP',
    check: (hp: number | null) => hp !== null && hp >= 1.5 && hp <= 2.0,
  },
  { id: '3.0+', label: 'Mayor a 2.0 HP', check: (hp: number | null) => hp !== null && hp > 2.0 },
];

const HOME_MAX_PRODUCTS = 6;

export function PublicStorefront({
  productos,
  blogPosts,
  config,
  contenidoWeb,
  onAddToCart,
  onSelectSku,
  onSelectPost,
  onOpenCatalogPage,
  onOpenBlogPage,
  onOpenAdvisor,
}: PublicStorefrontProps) {
  const [search, setSearch] = useState('');
  const [categoria, setCategoria] = useState<string>('TODAS');
  const [marca, setMarca] = useState<string>('TODAS');
  const [voltaje, setVoltaje] = useState<string>('TODOS');
  const [potencia, setPotencia] = useState<string>('TODAS');
  const [disponibilidad, setDisponibilidad] = useState<'TODAS' | 'DISPONIBLE' | 'A_PEDIDO'>(
    'TODAS'
  );
  const [soloKits, setSoloKits] = useState(false);

  const [draftCategoria, setDraftCategoria] = useState<string>('TODAS');
  const [draftMarca, setDraftMarca] = useState<string>('TODAS');
  const [draftVoltaje, setDraftVoltaje] = useState<string>('TODOS');
  const [draftPotencia, setDraftPotencia] = useState<string>('TODAS');
  const [draftDisponibilidad, setDraftDisponibilidad] = useState<
    'TODAS' | 'DISPONIBLE' | 'A_PEDIDO'
  >('TODAS');
  const [draftSoloKits, setDraftSoloKits] = useState(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [wizardFilter, setWizardFilter] = useState<WizardCriteria | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    setHeroImgError(false);
  }, [contenidoWeb.hero_imagen_url]);

  const tc = config.tipo_cambio_usd_pen;

  const featuredProduct = useMemo(
    () => productos.find((p) => p.sku === 'KIT-HID-PED50') ?? productos[0] ?? null,
    [productos]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of CATEGORIAS) {
      map.set(c, 0);
    }
    let kits = 0;
    for (const p of productos) {
      map.set(p.categoria, (map.get(p.categoria) ?? 0) + 1);
      if (p.es_kit) kits += 1;
    }
    return { map, kits };
  }, [productos]);

  const filteredProductos = useMemo(() => {
    return productos.filter((p) => {
      if (soloKits && !p.es_kit) return false;
      if (categoria !== 'TODAS' && p.categoria !== categoria) return false;
      if (marca !== 'TODAS' && p.marca !== marca) return false;
      if (voltaje !== 'TODOS' && p.voltaje !== voltaje) return false;
      if (disponibilidad === 'DISPONIBLE' && p.stock_actual <= 0) return false;
      if (disponibilidad === 'A_PEDIDO' && p.estado_stock !== 'A_PEDIDO') return false;

      if (potencia !== 'TODAS') {
        const rule = POTENCIAS.find((r) => r.id === potencia);
        if (rule && !rule.check(p.potencia_hp)) return false;
      }

      if (!matchesWizardCriteria(p, wizardFilter)) {
        return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay =
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.marca.toLowerCase().includes(q) ||
          p.categoria.toLowerCase().includes(q) ||
          p.descripcion.toLowerCase().includes(q);
        if (!hay) return false;
      }
      return true;
    });
  }, [
    productos,
    soloKits,
    categoria,
    marca,
    voltaje,
    potencia,
    disponibilidad,
    wizardFilter,
    search,
  ]);

  const homeProductos = useMemo(
    () => filteredProductos.slice(0, HOME_MAX_PRODUCTS),
    [filteredProductos]
  );

  const handleApplyWizard = (criteria: WizardCriteria) => {
    setWizardFilter(criteria);
    setCategoria('TODAS');
    setMarca('TODAS');
    setVoltaje('TODOS');
    setPotencia('TODAS');
    setDisponibilidad('TODAS');
    setSoloKits(false);
    setDraftCategoria('TODAS');
    setDraftMarca('TODAS');
    setDraftVoltaje('TODOS');
    setDraftPotencia('TODAS');
    setDraftDisponibilidad('TODAS');
    setDraftSoloKits(false);
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleClearAllFilters = () => {
    setSearch('');
    setCategoria('TODAS');
    setMarca('TODAS');
    setVoltaje('TODOS');
    setPotencia('TODAS');
    setDisponibilidad('TODAS');
    setSoloKits(false);
    setDraftCategoria('TODAS');
    setDraftMarca('TODAS');
    setDraftVoltaje('TODOS');
    setDraftPotencia('TODAS');
    setDraftDisponibilidad('TODAS');
    setDraftSoloKits(false);
    setWizardFilter(null);
    setFiltersOpen(false);
  };

  const handleApplyHomeFilters = () => {
    setCategoria(draftCategoria);
    setMarca(draftMarca);
    setVoltaje(draftVoltaje);
    setPotencia(draftPotencia);
    setDisponibilidad(draftDisponibilidad);
    setSoloKits(draftSoloKits);
    setFiltersOpen(false);
  };

  const handleGoToFullCatalog = () => {
    const nextCat = filtersOpen ? draftCategoria : categoria;
    const nextMarca = filtersOpen ? draftMarca : marca;
    const nextVoltaje = filtersOpen ? draftVoltaje : voltaje;
    const nextPotencia = filtersOpen ? draftPotencia : potencia;
    const nextDisp = filtersOpen ? draftDisponibilidad : disponibilidad;
    const nextKits = filtersOpen ? draftSoloKits : soloKits;

    onOpenCatalogPage({
      query: search.trim() || undefined,
      categoria: nextCat !== 'TODAS' ? nextCat : undefined,
      marca: nextMarca !== 'TODAS' ? nextMarca : undefined,
      voltaje: nextVoltaje !== 'TODOS' ? nextVoltaje : undefined,
      potencia: nextPotencia !== 'TODAS' ? nextPotencia : undefined,
      disponibilidad: nextDisp !== 'TODAS' ? nextDisp : undefined,
      onlyKits: nextKits,
      wizardCriteria: wizardFilter ?? undefined,
      nonce: Date.now(),
    });
  };

  const activeFilterCount =
    (categoria !== 'TODAS' ? 1 : 0) +
    (marca !== 'TODAS' ? 1 : 0) +
    (voltaje !== 'TODOS' ? 1 : 0) +
    (potencia !== 'TODAS' ? 1 : 0) +
    (disponibilidad !== 'TODAS' ? 1 : 0) +
    (soloKits ? 1 : 0) +
    (wizardFilter ? 1 : 0);

  return (
    <div className="pb-14 md:pb-0">
      {/* Hero Section — Mobile-first editorial rhythm & visible Selección Destacada */}
      <section className="relative overflow-hidden bg-slate-900 text-white border-b border-slate-800 min-h-[520px] sm:min-h-[560px] lg:min-h-[620px] flex items-center">
        {contenidoWeb.hero_imagen_url && !heroImgError && (
          <>
            <img
              src={contenidoWeb.hero_imagen_url}
              alt="Sala de bombas hidráulicas y sistemas hidroneumáticos Sergel Perú"
              referrerPolicy="no-referrer"
              fetchPriority="high"
              decoding="async"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-slate-950/92 via-slate-900/84 to-slate-950/94 lg:bg-gradient-to-r lg:from-slate-950/94 lg:via-slate-900/82 lg:to-slate-900/68"
            />
          </>
        )}

        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-12 sm:pt-20 lg:pt-24 pb-[40px] grid grid-cols-1 lg:grid-cols-12 gap-9 sm:gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5 sm:space-y-6 -mt-[15px]">
            <p className="text-xs font-medium tracking-wide text-sky-300 leading-relaxed">
              {contenidoWeb.hero_etiqueta}
            </p>

            <h1 className="text-[1.75rem] leading-[1.22] sm:text-4xl sm:leading-[1.14] lg:text-5xl font-bold tracking-tight text-balance text-white">
              {contenidoWeb.hero_titulo}
            </h1>

            <p className="text-[15px] leading-[1.72] sm:text-lg sm:leading-relaxed text-slate-200 max-w-xl">
              {contenidoWeb.hero_subtitulo}
            </p>

            <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenCatalogPage({ nonce: Date.now() })}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-sky-600 text-white text-sm font-semibold rounded-lg hover:bg-sky-500 transition-colors min-h-[46px] sm:min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explorar Catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAdvisor()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900/80 text-slate-100 text-sm font-semibold rounded-lg border border-white/20 hover:bg-slate-800 transition-colors min-h-[46px] sm:min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bot className="w-4 h-4 text-sky-400" />
                <span>Asesor Técnico IA</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCatalogPage({ onlyKits: true, nonce: Date.now() })}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-3 text-slate-200 text-sm font-semibold hover:text-white transition-colors min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Ver Kits Hidroneumáticos →</span>
              </button>
            </div>

            {/* Clean unboxed operational facts */}
            <div className="pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs text-slate-300 font-mono tabular-nums">
              <span>T.C. hoy: S/ {tc.toFixed(3)}</span>
              <span aria-hidden="true">·</span>
              <span>Precios inc. IGV</span>
              <span aria-hidden="true">·</span>
              <span>Garantía 12–24 meses</span>
            </div>
          </div>

          {/* Selección Destacada — visible on mobile & desktop */}
          {featuredProduct && (
            <div className="lg:col-span-5 bg-slate-900/80 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-300 pb-3.5 border-b border-white/10">
                <span className="font-semibold tracking-wide text-slate-200">
                  Selección Destacada
                </span>
                <span className="font-mono text-sky-400">
                  {featuredProduct.stock_actual > 0
                    ? `Stock Lima (${featuredProduct.stock_actual})`
                    : 'A pedido'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSelectSku(featuredProduct.sku)}
                className="block w-full text-left cursor-pointer group"
              >
                <PumpIllustration
                  categoria={featuredProduct.categoria}
                  marca={featuredProduct.marca}
                  esKit={featuredProduct.es_kit}
                  imagenUrl={featuredProduct.imagen_url}
                  alt={featuredProduct.nombre}
                  className="h-40 sm:h-44 rounded-xl bg-slate-100 transition-transform duration-150 group-hover:scale-[1.01]"
                />
              </button>

              <div className="space-y-2">
                <div className="text-xs text-slate-300 leading-relaxed">
                  {featuredProduct.categoria}
                  {featuredProduct.potencia_hp ? ` · ${featuredProduct.potencia_hp} HP` : ''} ·{' '}
                  {featuredProduct.voltaje}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectSku(featuredProduct.sku)}
                  className="text-left block cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-bold text-white leading-snug hover:text-sky-300 transition-colors">
                    {featuredProduct.nombre}
                  </div>
                </button>
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono tabular-nums">
                    <span className="text-lg font-bold text-white">
                      {formatPen(featuredProduct.precio_usd, tc)}
                    </span>
                    <span className="text-xs text-slate-300 ml-2">
                      / {formatUsd(featuredProduct.precio_usd)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectSku(featuredProduct.sku)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap min-h-[40px] cursor-pointer"
                  >
                    <span>Ver ficha técnica →</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-14">
        {/* Guided Technical Wizard */}
        <TechnicalWizard
          onApply={handleApplyWizard}
          onReset={handleClearAllFilters}
          onOpenAdvisor={() => onOpenAdvisor()}
        />

        {/* Featured Catalog Preview (Max 6 products on Home + CTA to /catalogo) */}
        <section id="catalogo" className="space-y-4 sm:space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-sky-700 mb-1">
                Selección destacada · Stock en Lima
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                {soloKits ? 'Kits Hidroneumáticos Destacados' : 'Equipos y Kits Recomendados'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 font-mono tabular-nums">
                {homeProductos.length} de {filteredProductos.length} equipos (Total:{' '}
                {productos.length}) · T.C. S/ {tc.toFixed(3)}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar modelo, marca o SKU..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(!filtersOpen)}
                  aria-expanded={filtersOpen}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer ${
                    filtersOpen || activeFilterCount > 0
                      ? 'bg-sky-50 border-sky-200 text-sky-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                </button>

                <button
                  type="button"
                  onClick={handleGoToFullCatalog}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="sm:hidden">Ver catálogo</span>
                  <span className="hidden sm:inline">Ver catálogo ({productos.length})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Complete Catalog Filter Panel (forwarded to /catalogo) */}
          {filtersOpen && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-bold text-slate-900">
                  Filtros técnicos del catálogo
                </span>
                <span className="text-[11px] text-slate-500">
                  Se mantienen al ir al catálogo completo
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Presentación
                  </label>
                  <div className="flex rounded-lg bg-slate-100 p-1 min-h-[42px]">
                    <button
                      type="button"
                      onClick={() => setDraftSoloKits(false)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        !draftSoloKits ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftSoloKits(true)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        draftSoloKits ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Solo Kits ({categoryCounts.kits})
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tipo de bomba
                  </label>
                  <select
                    value={draftCategoria}
                    onChange={(e) => setDraftCategoria(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                  >
                    <option value="TODAS">Todas las categorías ({productos.length})</option>
                    {CATEGORIAS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat} ({categoryCounts.map.get(cat) ?? 0})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Marca
                  </label>
                  <select
                    value={draftMarca}
                    onChange={(e) => setDraftMarca(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                  >
                    <option value="TODAS">Todas las marcas</option>
                    {MARCAS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Potencia (HP)
                  </label>
                  <select
                    value={draftPotencia}
                    onChange={(e) => setDraftPotencia(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                  >
                    <option value="TODAS">Cualquier potencia</option>
                    {POTENCIAS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tensión / Voltaje
                  </label>
                  <select
                    value={draftVoltaje}
                    onChange={(e) => setDraftVoltaje(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                  >
                    <option value="TODOS">Todos los voltajes</option>
                    {VOLTAJES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Disponibilidad
                  </label>
                  <select
                    value={draftDisponibilidad}
                    onChange={(e) =>
                      setDraftDisponibilidad(e.target.value as 'TODAS' | 'DISPONIBLE' | 'A_PEDIDO')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[42px]"
                  >
                    <option value="TODAS">Todo el catálogo</option>
                    <option value="DISPONIBLE">Stock Inmediato en Lima</option>
                    <option value="A_PEDIDO">Sobre Pedido (48h)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 min-h-[40px] cursor-pointer"
                >
                  Restablecer
                </button>
                <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <button
                    type="button"
                    onClick={handleGoToFullCatalog}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 min-h-[42px] cursor-pointer"
                  >
                    <span>Abrir en catálogo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyHomeFilters}
                    className="inline-flex items-center justify-center px-5 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 min-h-[42px] cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Active Filter summary */}
          {(wizardFilter ||
            categoria !== 'TODAS' ||
            marca !== 'TODAS' ||
            voltaje !== 'TODOS' ||
            potencia !== 'TODAS' ||
            disponibilidad !== 'TODAS' ||
            soloKits ||
            search.trim()) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-sky-700" />
                <span className="font-semibold">Filtros:</span>
                {soloKits && <span>Solo Kits ·</span>}
                {categoria !== 'TODAS' && <span>{categoria} ·</span>}
                {marca !== 'TODAS' && <span>{marca} ·</span>}
                {potencia !== 'TODAS' && <span>{potencia} HP ·</span>}
                {voltaje !== 'TODOS' && <span>{voltaje} ·</span>}
                {disponibilidad !== 'TODAS' && (
                  <span>
                    {disponibilidad === 'DISPONIBLE' ? 'Stock inmediato' : 'Sobre pedido'} ·
                  </span>
                )}
                {search.trim() && <span>“{search.trim()}” ·</span>}
                {wizardFilter?.aplicacion && <span>{wizardFilter.aplicacion} ·</span>}
                {wizardFilter?.voltaje && <span>{wizardFilter.voltaje}</span>}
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

          {/* Symmetrical 3-column Grid (Max 6 Products on Homepage) */}
          {homeProductos.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm sm:text-base font-semibold text-slate-900">
                No se encontraron equipos con los filtros seleccionados.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="px-4 py-2 text-xs sm:text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Restablecer vista
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCatalogPage({ nonce: Date.now() })}
                  className="px-4 py-2 text-xs sm:text-sm font-medium bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                >
                  Ir al catálogo completo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {homeProductos.map((producto) => {
                const agotado =
                  producto.stock_actual === 0 && producto.estado_stock === 'AGOTADO';
                return (
                  <article
                    key={producto.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectSku(producto.sku)}
                        className="w-full text-left cursor-pointer block"
                      >
                        <PumpIllustration
                          categoria={producto.categoria}
                          marca={producto.marca}
                          esKit={producto.es_kit}
                          imagenUrl={producto.imagen_url}
                          alt={producto.nombre}
                          className="h-36 sm:h-44 border-b border-slate-100"
                        />
                      </button>

                      <div className="p-4 sm:p-5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">{producto.marca}</span>
                          <span aria-hidden="true">·</span>
                          <span className="hidden sm:inline">{producto.categoria}</span>
                          {producto.potencia_hp ? (
                            <>
                              <span className="hidden sm:inline" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono tabular-nums">
                                {producto.potencia_hp} HP
                              </span>
                            </>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectSku(producto.sku)}
                          className="text-left mt-1 sm:mt-1.5 block cursor-pointer"
                        >
                          <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug hover:text-sky-700 transition-colors line-clamp-2">
                            {producto.nombre}
                          </h3>
                        </button>

                        <div className="hidden sm:flex mt-2.5 flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-500">
                          <span>SKU: {producto.sku}</span>
                          {producto.caudal_max ? <span>Q: {producto.caudal_max} L/m</span> : null}
                          {producto.altura_max ? <span>H: {producto.altura_max} m</span> : null}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-slate-100 space-y-2.5 sm:space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
                            {formatPen(producto.precio_usd, tc)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {formatUsd(producto.precio_usd)} · Inc. IGV
                          </div>
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            producto.stock_actual > 0
                              ? 'text-emerald-700'
                              : producto.estado_stock === 'A_PEDIDO'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {producto.stock_actual > 0
                            ? `Stock: ${producto.stock_actual}`
                            : producto.estado_stock === 'A_PEDIDO'
                              ? 'A pedido'
                              : 'Agotado'}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectSku(producto.sku)}
                          className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors min-h-[40px] cursor-pointer"
                        >
                          Ficha
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(producto)}
                          disabled={agotado}
                          className="px-3 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[40px] cursor-pointer"
                        >
                          Cotizar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Ver más -> Full Catalog Page CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 sm:px-6 py-4">
            <p className="text-xs sm:text-sm text-slate-600">
              Explora los{' '}
              <span className="font-semibold text-slate-900">{productos.length} equipos</span> con
              vista en cuadrícula o lista y filtros técnicos completos.
            </p>
            <button
              type="button"
              onClick={handleGoToFullCatalog}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
            >
              <span>Ver más equipos en el Catálogo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Technical Blog Section (Max 3 articles on Home + CTA to /blog) */}
        <BlogSection
          posts={blogPosts}
          onSelectPost={onSelectPost}
          onOpenBlogPage={onOpenBlogPage}
        />

        {/* Trust Blocks, Payments & Location */}
        <section
          id="confianza"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 lg:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8"
        >
          <div className="space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <Building2 className="w-4 h-4 text-sky-700" />
              <span>Facturación Electrónica SUNAT</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {contenidoWeb.razon_social} · RUC <span className="font-mono">{contenidoWeb.ruc}</span>. Emitimos
              Factura y Boleta Electrónica válida para crédito fiscal y obras públicas.
            </p>
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-sky-700" />
              <span>Garantía Oficial y Taller Local</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {contenidoWeb.garantia_texto}
            </p>
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 className="w-4 h-4 text-sky-700" />
              <span>Cuentas Oficiales y Billeteras</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {contenidoWeb.bancos_texto}
            </p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${contenidoWeb.direccion_almacen}, Lima, Peru`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="pt-1 inline-flex items-start gap-1.5 text-xs text-sky-700 hover:text-sky-900 font-medium transition-colors group"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
              <span className="underline decoration-sky-200 underline-offset-2 group-hover:decoration-sky-600">
                Almacén Central: {contenidoWeb.direccion_almacen} (Ver en Google Maps)
              </span>
              <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 text-sky-500" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
