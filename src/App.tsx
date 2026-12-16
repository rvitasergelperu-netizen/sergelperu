import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Compass,
  Home,
  Layers,
  Menu,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AiAdvisorWidget } from './components/AiAdvisorWidget.tsx';
import { BlogArticlePage } from './components/BlogArticlePage.tsx';
import { BlogCatalogPage } from './components/BlogCatalogPage.tsx';
import { CatalogPage, type CatalogPageInitialFilter } from './components/CatalogPage.tsx';
import { MiniErpAdmin } from './components/MiniErpAdmin.tsx';
import { NavbarSearch } from './components/NavbarSearch.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { PublicStorefront } from './components/PublicStorefront.tsx';
import { QuoteCartDrawer } from './components/QuoteCartDrawer.tsx';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton.tsx';
import { useDialogFocusTrap } from './hooks/useDialogFocusTrap.ts';
import { getFreshIdToken } from './lib/firebase.ts';
import { apiDatos, formatPenRaw } from './services/apiDatos.ts';
import type { BlogPost, CatalogoSnapshot, CartItem, ErpDatabase, Producto } from './types/erp.ts';

const CART_STORAGE_KEY = 'sergel_cotizacion_cart_v1';
const DEFAULT_FACEBOOK_URL =
  'https://www.facebook.com/search/top?q=sergel%20eirl%20-%20sistema%20de%20bombeo';

function getSafeExternalHref(rawUrl: string | undefined, fallback: string): string {
  const value = String(rawUrl ?? '').trim();
  if (!value) return fallback;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

type AppView = 'storefront' | 'catalogo' | 'blog-index' | 'blog-article' | 'admin';

function parseRouteFromLocation(): {
  view: AppView;
  blogSlug: string | null;
} {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/admin' || path.startsWith('/admin/')) {
    return { view: 'admin', blogSlug: null };
  }
  if (path === '/catalogo') {
    return { view: 'catalogo', blogSlug: null };
  }
  if (path === '/blog') {
    return { view: 'blog-index', blogSlug: null };
  }
  if (path.startsWith('/blog/')) {
    const slug = decodeURIComponent(path.slice('/blog/'.length)).replace(/\/+$/, '');
    if (slug) {
      return { view: 'blog-article', blogSlug: slug };
    }
    return { view: 'blog-index', blogSlug: null };
  }
  return { view: 'storefront', blogSlug: null };
}

export default function App() {
  const initialRoute = parseRouteFromLocation();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(initialRoute.blogSlug);

  const [snapshot, setSnapshot] = useState<CatalogoSnapshot | null>(null);
  const [erpDb, setErpDb] = useState<ErpDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSku, setSelectedSku] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('sku');
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(mobileMenuOpen, mobileMenuRef, () => setMobileMenuOpen(false));
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [advisorPrefill, setAdvisorPrefill] = useState<string | null>(null);
  const [catalogInitialFilter, setCatalogInitialFilter] =
    useState<CatalogPageInitialFilter | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromLocation();
      setView(next.view);
      setActiveBlogSlug(next.blogSlug);
      const params = new URLSearchParams(window.location.search);
      setSelectedSku(params.get('sku'));
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    setCart((prev) => {
      if (prev.length === 0) return prev;
      const bySku = new Map(snapshot.productos.map((p) => [p.sku, p]));
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const fresh = bySku.get(item.producto.sku);
        if (!fresh || !fresh.activo) {
          changed = true;
          continue;
        }
        const agotado = fresh.stock_actual === 0 && fresh.estado_stock === 'AGOTADO';
        if (agotado) {
          changed = true;
          continue;
        }
        const maxQty =
          fresh.estado_stock === 'A_PEDIDO'
            ? item.cantidad
            : Math.max(1, Math.min(item.cantidad, fresh.stock_actual));
        if (
          maxQty !== item.cantidad ||
          fresh.precio_usd !== item.producto.precio_usd ||
          fresh.nombre !== item.producto.nombre ||
          fresh.stock_actual !== item.producto.stock_actual ||
          fresh.estado_stock !== item.producto.estado_stock ||
          fresh.imagen_url !== item.producto.imagen_url
        ) {
          changed = true;
        }
        next.push({ producto: fresh, cantidad: maxQty });
      }
      return changed ? next : prev;
    });
  }, [snapshot]);

  const loadPublic = useCallback(async () => {
    const data = await apiDatos.getPublicCatalogo();
    setSnapshot(data);
  }, []);

  const loadAdmin = useCallback(async () => {
    const token = await getFreshIdToken().catch(() => null);
    if (!token) {
      setErpDb(null);
      return;
    }
    try {
      const data = await apiDatos.getErpBootstrap();
      setErpDb(data);
    } catch {
      setErpDb(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const pub = await apiDatos.getPublicCatalogo();
        if (active) {
          setSnapshot(pub);
          setError(null);
        }
        const token = await getFreshIdToken().catch(() => null);
        if (token) {
          const admin = await apiDatos.getErpBootstrap().catch(() => null);
          if (active) setErpDb(admin);
        }
      } catch (err) {
        if (active) {
          setError((err as Error).message || 'No se pudo cargar el catálogo.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSku = (sku: string | null) => {
    setSelectedSku(sku);
    const params = new URLSearchParams(window.location.search);
    if (sku) {
      params.set('sku', sku);
    } else {
      params.delete('sku');
    }
    const qs = params.toString();
    window.history.replaceState({}, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  };

  const handleNavigateHome = () => {
    setView('storefront');
    setActiveBlogSlug(null);
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPost = (post: BlogPost) => {
    setActiveBlogSlug(post.slug);
    setView('blog-article');
    window.history.pushState({}, '', `/blog/${encodeURIComponent(post.slug)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCatalogPage = (filter?: CatalogPageInitialFilter) => {
    setCatalogInitialFilter(filter ?? null);
    setView('catalogo');
    setActiveBlogSlug(null);
    window.history.pushState({}, '', '/catalogo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBlogPage = () => {
    setView('blog-index');
    setActiveBlogSlug(null);
    window.history.pushState({}, '', '/blog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = () => {
    setView('admin');
    setActiveBlogSlug(null);
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void loadAdmin();
  };

  const handleAddToCart = (producto: Producto) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.producto.sku === producto.sku);
      if (existing) {
        return prev.map((i) =>
          i.producto.sku === producto.sku ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { producto, cantidad: 1 }];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (sku: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.producto.sku === sku ? { ...item, cantidad: item.cantidad + delta } : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const handleRemoveItem = (sku: string) => {
    setCart((prev) => prev.filter((item) => item.producto.sku !== sku));
  };

  const handleNavToSection = (sectionId: string) => {
    if (sectionId === 'asistente' && view === 'catalogo') {
      setCatalogInitialFilter((prev) => ({ ...(prev ?? {}), openWizard: true, nonce: Date.now() }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (view !== 'storefront') {
      setView('storefront');
      setActiveBlogSlug(null);
      window.history.pushState({}, '', '/');
    }
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleOpenAdvisor = (prefillPrompt?: string) => {
    if (prefillPrompt) {
      setAdvisorPrefill(prefillPrompt);
    }
    setAdvisorOpen(true);
  };

  const handleSearchCatalog = (query: string, onlyKits = false) => {
    handleOpenCatalogPage({ query, onlyKits, nonce: Date.now() });
  };

  const activeBlogPost = useMemo(() => {
    if (!snapshot || !activeBlogSlug) return null;
    return (snapshot.blog_posts ?? []).find((b) => b.slug === activeBlogSlug) ?? null;
  }, [snapshot, activeBlogSlug]);

  const selectedProduct = useMemo(() => {
    if (!snapshot || !selectedSku) return null;
    return snapshot.productos.find((p) => p.sku === selectedSku) ?? null;
  }, [snapshot, selectedSku]);

  const tc = snapshot?.configuracion.tipo_cambio_usd_pen ?? 3.785;
  const totalItems = cart.reduce((acc, item) => acc + item.cantidad, 0);
  const totalPen = cart.reduce(
    (acc, item) => acc + item.producto.precio_usd * tc * item.cantidad,
    0
  );

  // Dynamic SEO metadata, canonical URL, and Schema.org JSON-LD per route / product / article
  useEffect(() => {
    const baseOrigin = window.location.origin;
    const canonicalUrl = `${baseOrigin}${window.location.pathname}${selectedSku ? `?sku=${encodeURIComponent(selectedSku)}` : ''}`;

    let title = 'Sergel Perú — Electrobombas y Sistemas Hidroneumáticos';
    let description =
      'Comercialización e importación técnica de electrobombas, bombas sumergibles, sistemas hidroneumáticos y motobombas en Lima y Perú. Cotización por WhatsApp y facturación SUNAT.';

    if (selectedProduct) {
      title = `${selectedProduct.nombre} (${selectedProduct.sku}) | Sergel Perú`;
      description = selectedProduct.descripcion.slice(0, 158);
    } else if (view === 'catalogo') {
      title = 'Catálogo Técnico de Bombas de Agua | Sergel Perú';
      description =
        'Filtra electrobombas periféricas, centrífugas, sumergibles, kits de presión constante y motobombas Pedrollo, Hidrostal, Pentax, Leo y Grundfos.';
    } else if (view === 'blog-index') {
      title = 'Blog Técnico de Ingeniería Hidráulica | Sergel Perú';
      description =
        'Guías prácticas de selección, instalación y mantenimiento de sistemas de bombeo y presión constante en Perú.';
    } else if (view === 'blog-article' && activeBlogPost) {
      title = `${activeBlogPost.titulo} | Blog Técnico Sergel Perú`;
      description = activeBlogPost.resumen.slice(0, 158);
    } else if (view === 'admin') {
      title = 'Mini-ERP Privado | Sergel Perú';
    }

    document.title = title;
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);

    const canonicalEl = document.getElementById('canonical-link');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', canonicalUrl);
    }

    let jsonLdPayload: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: snapshot?.contenido_web.razon_social ?? 'SERGEL PERÚ S.A.C.',
      url: baseOrigin,
      address: {
        '@type': 'PostalAddress',
        streetAddress: snapshot?.contenido_web.direccion_almacen ?? 'Av. Argentina 428, Cercado de Lima',
        addressLocality: 'Lima',
        addressCountry: 'PE',
      },
    };

    if (selectedProduct) {
      jsonLdPayload = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: selectedProduct.nombre,
        sku: selectedProduct.sku,
        brand: { '@type': 'Brand', name: selectedProduct.marca },
        description: selectedProduct.descripcion,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'PEN',
          price: (selectedProduct.precio_usd * tc).toFixed(2),
          availability:
            selectedProduct.stock_actual > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/PreOrder',
          url: canonicalUrl,
        },
      };
    } else if (view === 'blog-article' && activeBlogPost) {
      jsonLdPayload = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: activeBlogPost.titulo,
        description: activeBlogPost.resumen,
        datePublished: activeBlogPost.fecha_publicacion,
        author: { '@type': 'Organization', name: activeBlogPost.autor },
      };
    }

    let scriptEl = document.getElementById('sergel-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'sergel-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(jsonLdPayload);
  }, [view, selectedProduct, activeBlogPost, selectedSku, snapshot, tc]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict Single-Row Responsive Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-8">
          {/* Zone 1: Mobile Menu Trigger + Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center p-2 -ml-1.5 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg min-w-[40px] min-h-[40px] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNavigateHome}
              className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              SERGEL PERÚ
            </button>
          </div>

          {/* Zone 2: Concise single-line public nav links */}
          <nav className="hidden sm:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => handleOpenCatalogPage()}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'catalogo' ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => handleNavToSection('asistente')}
              className="hidden lg:inline-block hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Asistente
            </button>
            <button
              type="button"
              onClick={handleOpenBlogPage}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'blog-index' || view === 'blog-article'
                  ? 'text-sky-700 font-semibold'
                  : ''
              }`}
            >
              Blog Técnico
            </button>
            <button
              type="button"
              onClick={() => handleNavToSection('confianza')}
              className="hidden xl:inline-block hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Garantía y Pagos
            </button>
          </nav>

          {/* Zone 3: Responsive Navbar Search + Quote CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {snapshot && (
              <NavbarSearch
                productos={snapshot.productos}
                blogPosts={snapshot.blog_posts ?? []}
                contenidoWeb={snapshot.contenido_web}
                tipoCambio={tc}
                onSelectSku={(sku) => {
                  if (view === 'admin') {
                    setView('storefront');
                    window.history.pushState({}, '', '/');
                  }
                  handleSelectSku(sku);
                }}
                onSelectPost={handleSelectPost}
                onSearchCatalog={handleSearchCatalog}
                onNavigateSection={handleNavToSection}
                onOpenAdvisor={handleOpenAdvisor}
              />
            )}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Abrir cotización (${totalItems})`}
              title="Cotización"
              className="inline-flex items-center justify-center gap-1.5 min-w-[40px] h-10 px-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              {totalItems > 0 && (
                <span className="font-mono tabular-nums">{totalItems}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="animate-pulse space-y-6">
              <div className="h-64 bg-slate-200 rounded-xl" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="h-72 bg-slate-200 rounded-xl" />
                <div className="h-72 bg-slate-200 rounded-xl" />
                <div className="h-72 bg-slate-200 rounded-xl" />
              </div>
            </div>
          </div>
        ) : error || !snapshot ? (
          <div className="max-w-lg mx-auto my-16 p-6 bg-white border border-rose-200 rounded-xl text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error || 'No se pudo inicializar el sistema.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : view === 'admin' ? (
          <MiniErpAdmin
            db={erpDb}
            onDbChange={(nextDb) => {
              setErpDb(nextDb);
              if (nextDb) {
                setSnapshot({
                  generated_at: new Date().toISOString(),
                  configuracion: nextDb.configuracion,
                  contenido_web: nextDb.contenido_web,
                  productos: nextDb.productos.filter((p) => p.activo),
                  blog_posts: (nextDb.blog_posts ?? []).filter((b) => b.publicado),
                });
              }
            }}
            onRefreshPublic={loadPublic}
            onAuthenticated={loadAdmin}
            onExitAdmin={handleNavigateHome}
          />
        ) : view === 'catalogo' ? (
          <CatalogPage
            productos={snapshot.productos}
            config={snapshot.configuracion}
            onAddToCart={handleAddToCart}
            onSelectSku={handleSelectSku}
            onBackHome={handleNavigateHome}
            onOpenAdvisor={handleOpenAdvisor}
            initialFilter={catalogInitialFilter}
          />
        ) : view === 'blog-index' ? (
          <BlogCatalogPage
            posts={snapshot.blog_posts ?? []}
            onSelectPost={handleSelectPost}
            onBackHome={handleNavigateHome}
            onOpenAdvisor={handleOpenAdvisor}
          />
        ) : view === 'blog-article' && activeBlogPost ? (
          <BlogArticlePage
            post={activeBlogPost}
            allPosts={snapshot.blog_posts ?? []}
            productos={snapshot.productos}
            tipoCambio={tc}
            whatsappVentas={snapshot.configuracion.whatsapp_ventas}
            onBackToBlog={handleOpenBlogPage}
            onOpenCatalogPage={() => handleOpenCatalogPage()}
            onSelectPost={handleSelectPost}
            onSelectSku={handleSelectSku}
            onAddToCart={handleAddToCart}
            onOpenAdvisor={handleOpenAdvisor}
          />
        ) : (
          <PublicStorefront
            productos={snapshot.productos}
            blogPosts={snapshot.blog_posts ?? []}
            config={snapshot.configuracion}
            contenidoWeb={snapshot.contenido_web}
            onAddToCart={handleAddToCart}
            onSelectSku={handleSelectSku}
            onSelectPost={handleSelectPost}
            onOpenCatalogPage={handleOpenCatalogPage}
            onOpenBlogPage={handleOpenBlogPage}
            onOpenAdvisor={handleOpenAdvisor}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="text-xs text-slate-500">
              © {new Date().getFullYear()} {snapshot?.contenido_web.razon_social ?? 'SERGEL PERÚ S.A.C.'} · RUC{' '}
              {snapshot?.contenido_web.ruc ?? '20608491235'} · Lima, Perú
            </div>

            <a
              href={getSafeExternalHref(snapshot?.contenido_web.facebook_url, DEFAULT_FACEBOOK_URL)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-800 hover:text-sky-900 transition-colors self-start md:self-auto"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 text-[#1877F2] shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
              </svg>
              <span>Seguir en Facebook: sergel eirl - sistema de bombeo</span>
            </a>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={handleNavigateHome}
              className="hover:text-slate-900 cursor-pointer"
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => handleOpenCatalogPage()}
              className="hover:text-slate-900 cursor-pointer"
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={handleOpenBlogPage}
              className="hover:text-slate-900 cursor-pointer"
            >
              Blog Técnico
            </button>
            <button
              type="button"
              onClick={() => handleNavToSection('confianza')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Garantía y Pagos
            </button>
            <button
              type="button"
              onClick={handleOpenAdmin}
              className="hover:text-slate-900 cursor-pointer"
            >
              Acceso Mini-ERP
            </button>
            <a
              href="/data/catalogo.json"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 font-mono"
            >
              catalogo.json
            </a>
          </div>
        </div>
      </footer>

      {snapshot && view !== 'admin' && (
        <>
          <AiAdvisorWidget
            open={advisorOpen}
            onOpen={() => setAdvisorOpen(true)}
            onClose={() => setAdvisorOpen(false)}
            prefillQuery={advisorPrefill}
            onConsumePrefill={() => setAdvisorPrefill(null)}
            productos={snapshot.productos}
            tipoCambio={tc}
            whatsappVentas={snapshot.configuracion.whatsapp_ventas}
            hasStickyMobileBar={totalItems > 0}
            onSelectSku={handleSelectSku}
            onAddToCart={handleAddToCart}
          />

          <WhatsAppFloatingButton
            whatsappVentas={snapshot.configuracion.whatsapp_ventas}
            hasStickyMobileBar={totalItems > 0}
          />

          {totalItems > 0 && (
            <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-900 text-white border-t border-slate-800 px-4 py-2 flex items-center justify-between gap-3 h-14">
              <div className="min-w-0">
                <div className="text-xs text-slate-300 font-mono tabular-nums truncate">
                  {totalItems} {totalItems === 1 ? 'equipo' : 'equipos'} · {formatPenRaw(totalPen)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Confirmar Cotización</span>
              </button>
            </div>
          )}

          <ProductDetailModal
            producto={selectedProduct}
            allProductos={snapshot.productos}
            tipoCambio={tc}
            onClose={() => handleSelectSku(null)}
            onAddToCart={handleAddToCart}
            onSelectProducto={(p) => handleSelectSku(p.sku)}
          />
        </>
      )}

      {snapshot && (
        <QuoteCartDrawer
          open={cartOpen}
          items={cart}
          allProductos={snapshot.productos}
          config={snapshot.configuracion}
          onClose={() => setCartOpen(false)}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={() => setCart([])}
        />
      )}

      {/* Mobile & Tablet Slide-Over Navigation Menu */}
      {mobileMenuOpen && (
        <div
          ref={mobileMenuRef}
          tabIndex={-1}
          className="lg:hidden fixed inset-0 z-50 flex focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav className="relative z-10 w-80 max-w-[85vw] bg-white h-full flex flex-col justify-between shadow-2xl border-r border-slate-200">
            <div>
              <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between">
                <span className="font-display text-base font-extrabold tracking-tight text-slate-900">
                  SERGEL PERÚ
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Cerrar menú"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleNavigateHome();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <Home className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Inicio / Portada</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleOpenCatalogPage();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Catálogo de Equipos</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSearchCatalog('', true);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Kits Hidroneumáticos</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleNavToSection('asistente');
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Asistente: ¿Qué bomba necesito?</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleOpenAdvisor();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Asesor Virtual IA</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleOpenBlogPage();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Blog Técnico</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleNavToSection('confianza');
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 min-h-[48px] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Garantía, Pagos y Almacén</span>
                </button>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
              <div className="text-xs text-slate-600 font-mono tabular-nums">
                T.C. referencial: S/ {tc.toFixed(3)} · Inc. IGV
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCartOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 min-h-[44px] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="font-mono tabular-nums">Ver Cotización ({totalItems})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleOpenAdmin();
                }}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-900 py-1 cursor-pointer"
              >
                Acceso Mini-ERP
              </button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
