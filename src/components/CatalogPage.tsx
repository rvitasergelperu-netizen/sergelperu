import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bot,
  ChevronLeft,
  ChevronRight,
  Compass,
  Filter,
  LayoutGrid,
  List,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatPen, formatUsd } from '../services/apiDatos.ts';
import type {
  CategoriaBomba,
  ConfiguracionGlobal,
  MarcaBomba,
  Producto,
  VoltajeBomba,
} from '../types/erp.ts';
import { PumpIllustration } from './PumpIllustration.tsx';
import {
  formatWizardCriteriaSummary,
  matchesWizardCriteria,
  TechnicalWizard,
  type WizardCriteria,
} from './TechnicalWizard.tsx';

export interface CatalogPageInitialFilter {
  query?: string;
  categoria?: string;
  marca?: string;
  voltaje?: string;
  potencia?: string;
  disponibilidad?: 'TODAS' | 'DISPONIBLE' | 'A_PEDIDO';
  onlyKits?: boolean;
  wizardCriteria?: WizardCriteria;
  openWizard?: boolean;
  nonce?: number;
}

interface CatalogPageProps {
  productos: Producto[];
  config: ConfiguracionGlobal;
  onAddToCart: (producto: Producto) => void;
  onSelectSku: (sku: string | null) => void;
  onBackHome: () => void;
  onOpenAdvisor: (prefillPrompt?: string) => void;
  initialFilter?: CatalogPageInitialFilter | null;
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

type SortMode = 'destacados' | 'precio_asc' | 'precio_desc' | 'potencia_desc' | 'stock';
type ViewMode = 'cuadricula' | 'lista';

const PAGE_SIZE = 12;

function readCatalogParamsFromUrl(): CatalogPageInitialFilter {
  const params = new URLSearchParams(window.location.search);
  const disp = params.get('disp');
  return {
    query: params.get('q') ?? '',
    categoria: params.get('cat') || 'TODAS',
    marca: params.get('marca') || 'TODAS',
    voltaje: params.get('voltaje') || 'TODOS',
    potencia: params.get('hp') || 'TODAS',
    disponibilidad:
      disp === 'DISPONIBLE' || disp === 'A_PEDIDO' ? disp : 'TODAS',
    onlyKits: params.get('kits') === '1',
  };
}

export function CatalogPage({
  productos,
  config,
  onAddToCart,
  onSelectSku,
  onBackHome,
  onOpenAdvisor,
  initialFilter,
}: CatalogPageProps) {
  const urlDefaults = readCatalogParamsFromUrl();
  const [search, setSearch] = useState(initialFilter?.query ?? urlDefaults.query ?? '');
  const [categoria, setCategoria] = useState<string>(
    initialFilter?.categoria || urlDefaults.categoria || 'TODAS'
  );
  const [marca, setMarca] = useState<string>(
    initialFilter?.marca || urlDefaults.marca || 'TODAS'
  );
  const [voltaje, setVoltaje] = useState<string>(
    initialFilter?.voltaje || urlDefaults.voltaje || 'TODOS'
  );
  const [potencia, setPotencia] = useState<string>(
    initialFilter?.potencia || urlDefaults.potencia || 'TODAS'
  );
  const [disponibilidad, setDisponibilidad] = useState<'TODAS' | 'DISPONIBLE' | 'A_PEDIDO'>(
    initialFilter?.disponibilidad || urlDefaults.disponibilidad || 'TODAS'
  );
  const [soloKits, setSoloKits] = useState(
    initialFilter?.onlyKits !== undefined ? Boolean(initialFilter.onlyKits) : Boolean(urlDefaults.onlyKits)
  );

  // Draft filters inside sidebar, committed when clicking "Aplicar"
  const [draftCategoria, setDraftCategoria] = useState<string>(
    initialFilter?.categoria || urlDefaults.categoria || 'TODAS'
  );
  const [draftMarca, setDraftMarca] = useState<string>(
    initialFilter?.marca || urlDefaults.marca || 'TODAS'
  );
  const [draftVoltaje, setDraftVoltaje] = useState<string>(
    initialFilter?.voltaje || urlDefaults.voltaje || 'TODOS'
  );
  const [draftPotencia, setDraftPotencia] = useState<string>(
    initialFilter?.potencia || urlDefaults.potencia || 'TODAS'
  );
  const [draftDisponibilidad, setDraftDisponibilidad] = useState<
    'TODAS' | 'DISPONIBLE' | 'A_PEDIDO'
  >(initialFilter?.disponibilidad || urlDefaults.disponibilidad || 'TODAS');
  const [draftSoloKits, setDraftSoloKits] = useState(
    initialFilter?.onlyKits !== undefined ? Boolean(initialFilter.onlyKits) : Boolean(urlDefaults.onlyKits)
  );

  const [sortBy, setSortBy] = useState<SortMode>('destacados');
  const [viewMode, setViewMode] = useState<ViewMode>('cuadricula');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState<boolean>(Boolean(initialFilter?.openWizard));
  const [wizardFilter, setWizardFilter] = useState<WizardCriteria | null>(
    initialFilter?.wizardCriteria ?? null
  );
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!initialFilter) return;
    const nextCat = initialFilter.categoria || 'TODAS';
    const nextMarca = initialFilter.marca || 'TODAS';
    const nextVoltaje = initialFilter.voltaje || 'TODOS';
    const nextPotencia = initialFilter.potencia || 'TODAS';
    const nextDisp = initialFilter.disponibilidad || 'TODAS';
    const nextKits = Boolean(initialFilter.onlyKits);
    setSearch(initialFilter.query ?? '');
    setCategoria(nextCat);
    setSoloKits(nextKits);
    setMarca(nextMarca);
    setVoltaje(nextVoltaje);
    setPotencia(nextPotencia);
    setDisponibilidad(nextDisp);
    setDraftCategoria(nextCat);
    setDraftSoloKits(nextKits);
    setDraftMarca(nextMarca);
    setDraftVoltaje(nextVoltaje);
    setDraftPotencia(nextPotencia);
    setDraftDisponibilidad(nextDisp);
    setWizardFilter(initialFilter.wizardCriteria ?? null);
    if (initialFilter.openWizard) {
      setWizardOpen(true);
    }
    setPage(1);
  }, [initialFilter]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const setOrDel = (key: string, val: string | undefined) => {
      if (val) params.set(key, val);
      else params.delete(key);
    };
    setOrDel('q', search.trim() || undefined);
    setOrDel('cat', categoria !== 'TODAS' ? categoria : undefined);
    setOrDel('marca', marca !== 'TODAS' ? marca : undefined);
    setOrDel('voltaje', voltaje !== 'TODOS' ? voltaje : undefined);
    setOrDel('hp', potencia !== 'TODAS' ? potencia : undefined);
    setOrDel('disp', disponibilidad !== 'TODAS' ? disponibilidad : undefined);
    setOrDel('kits', soloKits ? '1' : undefined);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [search, categoria, marca, voltaje, potencia, disponibilidad, soloKits]);

  const tc = config.tipo_cambio_usd_pen;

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
  }, [productos, soloKits, categoria, marca, voltaje, potencia, disponibilidad, wizardFilter, search]);

  const sortedProductos = useMemo(() => {
    const list = [...filteredProductos];
    if (sortBy === 'precio_asc') {
      list.sort((a, b) => a.precio_usd - b.precio_usd);
    } else if (sortBy === 'precio_desc') {
      list.sort((a, b) => b.precio_usd - a.precio_usd);
    } else if (sortBy === 'potencia_desc') {
      list.sort((a, b) => (b.potencia_hp ?? -1) - (a.potencia_hp ?? -1));
    } else if (sortBy === 'stock') {
      list.sort((a, b) => b.stock_actual - a.stock_actual);
    }
    return list;
  }, [filteredProductos, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedProductos.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProductos = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedProductos.slice(start, start + PAGE_SIZE);
  }, [sortedProductos, safePage]);

  useEffect(() => {
    setPage(1);
  }, [search, categoria, marca, voltaje, potencia, disponibilidad, soloKits, sortBy]);

  const handleApplyDraftFilters = () => {
    setCategoria(draftCategoria);
    setMarca(draftMarca);
    setVoltaje(draftVoltaje);
    setPotencia(draftPotencia);
    setDisponibilidad(draftDisponibilidad);
    setSoloKits(draftSoloKits);
    setPage(1);
    setMobileFiltersOpen(false);
  };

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
    setPage(1);
    setWizardOpen(false);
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
    setSortBy('destacados');
    setPage(1);
    setMobileFiltersOpen(false);
  };

  const activeFacetCount =
    (categoria !== 'TODAS' ? 1 : 0) +
    (marca !== 'TODAS' ? 1 : 0) +
    (voltaje !== 'TODOS' ? 1 : 0) +
    (potencia !== 'TODAS' ? 1 : 0) +
    (disponibilidad !== 'TODAS' ? 1 : 0) +
    (soloKits ? 1 : 0) +
    (wizardFilter ? 1 : 0);

  const hasActiveFilters = Boolean(search.trim()) || activeFacetCount > 0;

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
          <span className="font-semibold text-slate-800">Catálogo Técnico</span>
        </div>
      </div>

      {/* Header + Minimalist Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-700 mb-0.5 sm:mb-1">
            Stock en Lima · Precios incluyen IGV (18%)
          </p>
          <h1 className="text-xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {soloKits ? 'Kits Hidroneumáticos y Presión Constante' : 'Catálogo Completo de Equipos'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1 font-mono tabular-nums">
            {sortedProductos.length} de {productos.length} equipos · T.C. S/ {tc.toFixed(3)}
          </p>
        </div>

        {/* Search + Wizard Trigger + Filter Trigger + Sort + Grid/List View Toggle */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={() => setWizardOpen((v) => !v)}
            aria-expanded={wizardOpen}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border min-h-[40px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              wizardOpen || wizardFilter
                ? 'bg-sky-700 border-sky-700 text-white hover:bg-sky-800'
                : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>¿Qué bomba necesito?</span>
          </button>

          <div className="relative flex-1 sm:w-56 lg:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar modelo, marca o SKU..."
              aria-label="Buscar en catálogo completo"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 min-h-[40px]"
            />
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
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                aria-label="Ordenar productos"
                className="w-full py-1.5 text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="destacados">Destacados</option>
                <option value="precio_asc">Menor precio</option>
                <option value="precio_desc">Mayor precio</option>
                <option value="potencia_desc">Mayor potencia</option>
                <option value="stock">Stock primero</option>
              </select>
            </div>

            {/* Grid / List View Switcher */}
            <div
              className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0"
              role="group"
              aria-label="Tipo de vista del catálogo"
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

      {/* Expandable Technical Wizard inside Catalog */}
      {wizardOpen && (
        <TechnicalWizard
          onApply={handleApplyWizard}
          onReset={handleClearAllFilters}
          onOpenAdvisor={() => onOpenAdvisor()}
        />
      )}

      {/* Active Filter Summary */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-sky-700" />
            <span className="font-semibold">Filtros:</span>
            {wizardFilter && (
              <span>Asistente ({formatWizardCriteriaSummary(wizardFilter)}) ·</span>
            )}
            {search.trim() && <span>“{search.trim()}” ·</span>}
            {soloKits && <span>Solo Kits ·</span>}
            {categoria !== 'TODAS' && <span>{categoria} ·</span>}
            {marca !== 'TODAS' && <span>{marca} ·</span>}
            {voltaje !== 'TODOS' && <span>{voltaje} ·</span>}
            {potencia !== 'TODAS' && <span>Potencia {potencia} HP ·</span>}
            {disponibilidad !== 'TODAS' && (
              <span>
                {disponibilidad === 'DISPONIBLE' ? 'Stock inmediato' : 'Sobre pedido'}
              </span>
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
        {/* Facet Sidebar (Includes Tipo de bomba inside Filters + Aplicar button) */}
        <aside
          className={`lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-5 lg:sticky lg:top-24 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Filtros técnicos</h2>
            {hasActiveFilters && (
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

          {/* Tipo de bomba inside Filters */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Tipo de bomba
            </label>
            <select
              value={draftCategoria}
              onChange={(e) => setDraftCategoria(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="TODAS">Todas las categorías ({productos.length})</option>
              {CATEGORIAS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat} ({categoryCounts.map.get(cat) ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">Marca</label>
            <select
              value={draftMarca}
              onChange={(e) => setDraftMarca(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="TODAS">Todas las marcas</option>
              {MARCAS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Potencia (HP)
            </label>
            <select
              value={draftPotencia}
              onChange={(e) => setDraftPotencia(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="TODAS">Cualquier potencia</option>
              {POTENCIAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Tensión / Voltaje
            </label>
            <select
              value={draftVoltaje}
              onChange={(e) => setDraftVoltaje(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="TODOS">Todos los voltajes</option>
              {VOLTAJES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Disponibilidad
            </label>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  ['TODAS', 'Todo el catálogo'],
                  ['DISPONIBLE', 'Stock Inmediato en Lima'],
                  ['A_PEDIDO', 'Sobre Pedido (48h)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDraftDisponibilidad(val)}
                  className={`text-left px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                    draftDisponibilidad === val
                      ? 'bg-sky-50 text-sky-900 border border-sky-200'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleApplyDraftFilters}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors min-h-[42px] cursor-pointer"
            >
              Aplicar
            </button>
          </div>
        </aside>

        {/* Product Results: Grid or Compact Horizontal List View */}
        <div className="lg:col-span-9 space-y-6">
          {paginatedProductos.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                No se encontraron equipos con los filtros seleccionados.
              </p>
              <p className="text-sm text-slate-500">
                Prueba limpiando los filtros o consulta directamente a nuestro Asesor Virtual IA.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Ver todos los equipos
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenAdvisor(
                      search ? `Busco información sobre: ${search}` : 'Ayúdame a elegir una bomba'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>Preguntar al Asesor IA</span>
                </button>
              </div>
            </div>
          ) : viewMode === 'cuadricula' ? (
            /* Grid View */
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {paginatedProductos.map((producto) => {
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
                          <span>{producto.categoria}</span>
                          {producto.potencia_hp ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {producto.potencia_hp} HP
                              </span>
                            </>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectSku(producto.sku)}
                          className="text-left mt-1.5 block cursor-pointer"
                        >
                          <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug hover:text-sky-700 transition-colors line-clamp-2">
                            {producto.nombre}
                          </h2>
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
                          <div className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-500">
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
                            ? `Stock: ${producto.stock_actual} un.`
                            : producto.estado_stock === 'A_PEDIDO'
                              ? 'Sobre pedido'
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
          ) : (
            /* True Compact Horizontal List View on ALL viewports (Mobile + Desktop) */
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {paginatedProductos.map((producto) => {
                const agotado =
                  producto.stock_actual === 0 && producto.estado_stock === 'AGOTADO';
                return (
                  <article
                    key={producto.id}
                    className="p-3 sm:p-5 flex items-start md:items-center gap-3 sm:gap-5 hover:bg-slate-50/70 transition-colors"
                  >
                    {/* Left Thumbnail stays left even on mobile */}
                    <button
                      type="button"
                      onClick={() => onSelectSku(producto.sku)}
                      className="w-20 h-20 sm:w-28 sm:h-24 md:w-36 md:h-28 shrink-0 rounded-lg overflow-hidden border border-slate-200 cursor-pointer"
                    >
                      <PumpIllustration
                        categoria={producto.categoria}
                        marca={producto.marca}
                        esKit={producto.es_kit}
                        imagenUrl={producto.imagen_url}
                        alt={producto.nombre}
                        className="w-full h-full"
                      />
                    </button>

                    {/* Center Specs & Title */}
                    <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{producto.marca}</span>
                        <span aria-hidden="true">·</span>
                        <span>{producto.categoria}</span>
                        <span className="hidden sm:inline" aria-hidden="true">
                          ·
                        </span>
                        <span className="hidden sm:inline font-mono">{producto.sku}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectSku(producto.sku)}
                        className="text-left block cursor-pointer"
                      >
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug hover:text-sky-700 transition-colors line-clamp-2">
                          {producto.nombre}
                        </h2>
                      </button>

                      <p className="hidden md:block text-xs text-slate-600 line-clamp-1">
                        {producto.descripcion}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] sm:text-xs font-mono tabular-nums text-slate-500">
                        {producto.potencia_hp ? <span>{producto.potencia_hp} HP</span> : null}
                        <span>{producto.voltaje}</span>
                        {producto.caudal_max ? (
                          <span className="hidden sm:inline">Q: {producto.caudal_max} L/m</span>
                        ) : null}
                        {producto.altura_max ? (
                          <span className="hidden sm:inline">H: {producto.altura_max} m</span>
                        ) : null}
                      </div>

                      {/* Mobile Inline Price + Compact Actions */}
                      <div className="md:hidden pt-1.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                            {formatPen(producto.precio_usd, tc)}
                          </div>
                          <div
                            className={`text-[11px] font-medium ${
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

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSelectSku(producto.sku)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 min-h-[36px] cursor-pointer"
                          >
                            Ficha
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddToCart(producto)}
                            disabled={agotado}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 disabled:opacity-45 min-h-[36px] cursor-pointer"
                          >
                            Cotizar
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Right Column */}
                    <div className="hidden md:flex md:w-48 shrink-0 border-l border-slate-100 pl-5 flex-col justify-between gap-3">
                      <div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                          {formatPen(producto.precio_usd, tc)}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {formatUsd(producto.precio_usd)} · Inc. IGV
                        </div>
                        <div
                          className={`mt-1 text-xs font-semibold ${
                            producto.stock_actual > 0
                              ? 'text-emerald-700'
                              : producto.estado_stock === 'A_PEDIDO'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {producto.stock_actual > 0
                            ? `Stock: ${producto.stock_actual} un.`
                            : producto.estado_stock === 'A_PEDIDO'
                              ? 'Sobre pedido (48h)'
                              : 'Agotado'}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => onAddToCart(producto)}
                          disabled={agotado}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[40px] cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Cotizar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectSku(producto.sku)}
                          className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors min-h-[38px] cursor-pointer"
                        >
                          Ficha técnica
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Página {safePage} de {totalPages} · {sortedProductos.length} equipos
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
