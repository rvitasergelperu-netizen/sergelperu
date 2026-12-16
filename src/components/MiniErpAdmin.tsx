import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Lock,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingCart,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap.ts';
import {
  apiDatos,
  exportVentasCsv,
  formatPen,
  formatPenRaw,
  formatUsd,
} from '../services/apiDatos.ts';
import type {
  CategoriaBomba,
  ContenidoWeb,
  ErpDatabase,
  MarcaBomba,
  OperacionVenta,
  Producto,
  TipoMovimiento,
  VoltajeBomba,
} from '../types/erp.ts';

interface MiniErpAdminProps {
  db: ErpDatabase | null;
  onDbChange: (nextDb: ErpDatabase | null) => void;
  onRefreshPublic: () => Promise<void>;
  onAuthenticated: () => Promise<void>;
  onExitAdmin: () => void;
}

type AdminTab = 'resumen' | 'cms' | 'catalogo' | 'kardex' | 'ventas' | 'blog';

export function MiniErpAdmin({
  db,
  onDbChange,
  onRefreshPublic,
  onAuthenticated,
  onExitAdmin,
}: MiniErpAdminProps) {
  const [loginError, setLoginError] = useState<string | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('resumen');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Config form state
  const [tcInput, setTcInput] = useState(String(db?.configuracion.tipo_cambio_usd_pen ?? 3.785));
  const [waInput, setWaInput] = useState(db?.configuracion.whatsapp_ventas ?? '51987654321');
  const [margenInput, setMargenInput] = useState(String(db?.configuracion.margen_minimo_pct ?? 18));

  // New Product form state
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodSku, setProdSku] = useState('');
  const [prodNombre, setProdNombre] = useState('');
  const [prodCategoria, setProdCategoria] = useState<CategoriaBomba>('Centrífugas');
  const [prodMarca, setProdMarca] = useState<MarcaBomba>('Pedrollo');
  const [prodHp, setProdHp] = useState('1.0');
  const [prodVoltaje, setProdVoltaje] = useState<VoltajeBomba>('Monofásico 220V');
  const [prodPrecioUsd, setProdPrecioUsd] = useState('220');
  const [prodCostoUsd, setProdCostoUsd] = useState('160');
  const [prodStockInicial, setProdStockInicial] = useState('5');
  const [prodEsKit, setProdEsKit] = useState(false);
  const [prodImagenUrl, setProdImagenUrl] = useState('');
  const [prodVideoUrl, setProdVideoUrl] = useState('');

  // Edit Product media/price modal
  const [editingProd, setEditingProd] = useState<Producto | null>(null);
  const [editProdPrecio, setEditProdPrecio] = useState('');
  const [editProdImg, setEditProdImg] = useState('');
  const [editProdVid, setEditProdVid] = useState('');
  const [editProdDesc, setEditProdDesc] = useState('');

  // Kardex form state
  const [movProductoId, setMovProductoId] = useState<number>(db?.productos[0]?.id ?? 1);
  const [movTipo, setMovTipo] = useState<TipoMovimiento>('INGRESO');
  const [movCantidad, setMovCantidad] = useState('5');
  const [movDoc, setMovDoc] = useState('GR-001-005120');
  const [movObs, setMovObs] = useState('Reposición de almacén Lima');
  const [kardexFilterTipo, setKardexFilterTipo] = useState<'TODOS' | TipoMovimiento>('TODOS');
  const [kardexSearch, setKardexSearch] = useState('');
  const [kardexDesde, setKardexDesde] = useState('');
  const [kardexHasta, setKardexHasta] = useState('');

  // Sale creation state (supports multiple items)
  const [showVentaForm, setShowVentaForm] = useState(false);
  const [ventaRazon, setVentaRazon] = useState('');
  const [ventaTipoDoc, setVentaTipoDoc] = useState<'RUC' | 'DNI' | 'CE'>('RUC');
  const [ventaNumDoc, setVentaNumDoc] = useState('');
  const [ventaTelefono, setVentaTelefono] = useState('');
  const [ventaDireccion, setVentaDireccion] = useState('Lima Metropolitana');
  const [ventaCondicion, setVentaCondicion] = useState<'CONTADO' | 'CREDITO'>('CREDITO');
  const [ventaDias, setVentaDias] = useState('15');
  const [ventaBancoOp, setVentaBancoOp] = useState('');
  const [ventaComprobante, setVentaComprobante] = useState<'FACTURA' | 'BOLETA'>('FACTURA');
  const [ventaItems, setVentaItems] = useState<Array<{ producto_id: number; cantidad: number }>>([
    { producto_id: db?.productos[0]?.id ?? 1, cantidad: 1 },
  ]);

  // Payment / SUNAT modal state
  const [editingVenta, setEditingVenta] = useState<OperacionVenta | null>(null);
  const [abonoInput, setAbonoInput] = useState('');
  const [sunatEstado, setSunatEstado] = useState<OperacionVenta['estado_sunat']>('EMITIDO');
  const [sunatSerie, setSunatSerie] = useState('');
  const [editVentaBancoOp, setEditVentaBancoOp] = useState('');
  const [editVentaPdfUrl, setEditVentaPdfUrl] = useState('');

  // Blog post creation & editing state
  const [blogTitulo, setBlogTitulo] = useState('');
  const [blogCategoria, setBlogCategoria] = useState('Guía Técnica');
  const [blogResumen, setBlogResumen] = useState('');
  const [blogContenido, setBlogContenido] = useState('');
  const [blogTiempo, setBlogTiempo] = useState('4 min de lectura');
  const [blogImagenUrl, setBlogImagenUrl] = useState('');
  const [blogRelatedSkus, setBlogRelatedSkus] = useState<string[]>([]);
  const [blogDestacado, setBlogDestacado] = useState(false);
  const [editingBlogId, setEditingBlogId] = useState<number | null>(null);
  const [editBlogImagen, setEditBlogImagen] = useState('');
  const [editBlogSkus, setEditBlogSkus] = useState<string[]>([]);
  const [editBlogDestacado, setEditBlogDestacado] = useState(false);

  // Web CMS state
  const [cmsForm, setCmsForm] = useState<ContenidoWeb>(
    db?.contenido_web ?? {
      hero_etiqueta: '',
      hero_titulo: '',
      hero_subtitulo: '',
      hero_imagen_url: '',
      razon_social: '',
      ruc: '',
      garantia_texto: '',
      bancos_texto: '',
      direccion_almacen: '',
      facebook_url: '',
    }
  );
  const [uploadingMedia, setUploadingMedia] = useState(false);

  useEffect(() => {
    if (db) {
      setTcInput(String(db.configuracion.tipo_cambio_usd_pen));
      setWaInput(db.configuracion.whatsapp_ventas);
      setMargenInput(String(db.configuracion.margen_minimo_pct));
      if (db.contenido_web) {
        setCmsForm(db.contenido_web);
      }
      if (db.productos.length > 0) {
        setMovProductoId((prev) => (db.productos.some((p) => p.id === prev) ? prev : db.productos[0].id));
        setVentaItems((prev) =>
          prev.map((row) =>
            db.productos.some((p) => p.id === row.producto_id)
              ? row
              : { ...row, producto_id: db.productos[0].id }
          )
        );
      }
    }
  }, [db]);

  const blogModalRef = useRef<HTMLDivElement | null>(null);
  const prodModalRef = useRef<HTMLDivElement | null>(null);
  const ventaModalRef = useRef<HTMLDivElement | null>(null);
  const resetModalRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(Boolean(editingBlogId), blogModalRef, () => setEditingBlogId(null));
  useDialogFocusTrap(Boolean(editingProd), prodModalRef, () => setEditingProd(null));
  useDialogFocusTrap(Boolean(editingVenta), ventaModalRef, () => setEditingVenta(null));
  useDialogFocusTrap(showResetConfirm, resetModalRef, () => setShowResetConfirm(false));

  const tc = db?.configuracion.tipo_cambio_usd_pen ?? 3.785;

  const kpis = useMemo(() => {
    if (!db) {
      return { valorStockUsd: 0, bajoStock: 0, porCobrarPen: 0, sunatPendientes: 0 };
    }
    const valorStockUsd = db.productos.reduce((acc, p) => acc + p.costo_usd * p.stock_actual, 0);
    const bajoStock = db.productos.filter((p) => p.stock_actual <= p.stock_minimo).length;
    const porCobrarPen = db.ventas
      .filter((v) => v.estado_sunat !== 'ANULADO')
      .reduce((acc, v) => acc + Math.max(0, v.total_operacion - v.monto_pagado), 0);
    const sunatPendientes = db.ventas.filter(
      (v) => v.estado_sunat === 'NO_EMITIDO' || v.estado_sunat === 'PENDIENTE'
    ).length;
    return { valorStockUsd, bajoStock, porCobrarPen, sunatPendientes };
  }, [db]);

  const filteredMovimientos = useMemo(() => {
    if (!db) return [];
    return db.movimientos.filter((m) => {
      if (kardexFilterTipo !== 'TODOS' && m.tipo_movimiento !== kardexFilterTipo) return false;
      const fechaYmd = m.fecha_movimiento.slice(0, 10);
      if (kardexDesde && fechaYmd < kardexDesde) return false;
      if (kardexHasta && fechaYmd > kardexHasta) return false;
      if (kardexSearch.trim()) {
        const q = kardexSearch.trim().toLowerCase();
        return (
          m.sku.toLowerCase().includes(q) ||
          m.documento_referencia.toLowerCase().includes(q) ||
          m.producto_nombre.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db, kardexFilterTipo, kardexSearch, kardexDesde, kardexHasta]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setBusy(true);
    try {
      const res = await apiDatos.updateConfiguracion({
        tipo_cambio_usd_pen: Number(tcInput),
        whatsapp_ventas: waInput,
        margen_minimo_pct: Number(margenInput),
      });
      onDbChange({ ...db, configuracion: res.configuracion });
      await onRefreshPublic();
      notify(
        'ok',
        `Tipo de cambio actualizado a S/ ${res.configuracion.tipo_cambio_usd_pen.toFixed(3)} y catálogo público regenerado.`
      );
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiDatos.createProducto({
        sku: prodSku,
        nombre: prodNombre,
        categoria: prodCategoria,
        marca: prodMarca,
        potencia_hp: prodHp ? Number(prodHp) : null,
        voltaje: prodVoltaje,
        precio_usd: Number(prodPrecioUsd),
        costo_usd: Number(prodCostoUsd),
        stock_actual: Number(prodStockInicial),
        es_kit: prodEsKit,
        imagen_url: prodImagenUrl || undefined,
        video_url: prodVideoUrl || undefined,
      });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      setShowProductForm(false);
      setProdSku('');
      setProdNombre('');
      setProdImagenUrl('');
      setProdVideoUrl('');
      notify('ok', 'Equipo agregado al catálogo y sincronizado con /data/catalogo.json.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadMediaFile = async (
    file: File,
    folder: 'productos' | 'hero' | 'videos' | 'blog',
    onDone: (url: string) => void
  ) => {
    setUploadingMedia(true);
    try {
      const res = await apiDatos.uploadMedia(file, folder);
      onDone(res.url);
      notify(
        'ok',
        res.storage === 'bunny'
          ? `Archivo subido a Bunny.net CDN: ${res.url}`
          : `Archivo guardado en servidor (${res.url}). Configura BUNNY_STORAGE_API_KEY para CDN externo.`
      );
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setBusy(true);
    try {
      const res = await apiDatos.updateContenidoWeb(cmsForm);
      onDbChange({ ...db, contenido_web: res.contenido_web });
      await onRefreshPublic();
      notify('ok', 'Contenido de la página web actualizado y publicado en /data/catalogo.json.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    setBusy(true);
    try {
      await apiDatos.updateProducto(editingProd.id, {
        precio_usd: Number(editProdPrecio),
        imagen_url: editProdImg.trim() || undefined,
        video_url: editProdVid.trim() || undefined,
        descripcion: editProdDesc.trim(),
      });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      setEditingProd(null);
      notify('ok', `Equipo ${editingProd.sku} actualizado correctamente.`);
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActivo = async (p: Producto) => {
    try {
      await apiDatos.updateProducto(p.id, { activo: !p.activo });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      notify('ok', `Visibilidad de ${p.sku} actualizada.`);
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleRegistrarMovimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiDatos.registrarMovimiento({
        producto_id: movProductoId,
        tipo_movimiento: movTipo,
        cantidad: Number(movCantidad),
        documento_referencia: movDoc,
        observaciones: movObs,
      });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      notify(
        'ok',
        `${movTipo} registrado para ${res.producto.sku}. Nuevo saldo: ${res.producto.stock_actual} un.`
      );
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegistrarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const validItems = ventaItems
        .map((it) => ({ producto_id: Number(it.producto_id), cantidad: Math.floor(Number(it.cantidad)) }))
        .filter((it) => it.producto_id > 0 && it.cantidad > 0);
      if (validItems.length === 0) {
        notify('err', 'Agrega al menos un equipo con cantidad válida.');
        setBusy(false);
        return;
      }
      const res = await apiDatos.registrarVenta({
        cliente_nombre_razon: ventaRazon,
        cliente_tipo_doc: ventaTipoDoc,
        cliente_num_doc: ventaNumDoc,
        cliente_telefono: ventaTelefono,
        direccion_envio: ventaDireccion,
        condicion_pago: ventaCondicion,
        dias_credito: ventaCondicion === 'CREDITO' ? Number(ventaDias) : undefined,
        numero_operacion_banco: ventaCondicion === 'CONTADO' ? ventaBancoOp : undefined,
        tipo_comprobante: ventaComprobante,
        items: validItems,
      });
      onDbChange(res.db);
      await onRefreshPublic();
      setShowVentaForm(false);
      setVentaRazon('');
      setVentaNumDoc('');
      setVentaBancoOp('');
      setVentaItems([{ producto_id: res.db.productos[0]?.id ?? 1, cantidad: 1 }]);
      notify(
        'ok',
        `Venta ${res.venta.codigo_operacion} registrada con salida automática de Kardex.`
      );
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const openVentaEdit = (v: OperacionVenta) => {
    setEditingVenta(v);
    const pendiente = Math.max(0, +(v.total_operacion - v.monto_pagado).toFixed(2));
    setAbonoInput(pendiente > 0 ? String(pendiente) : '');
    setSunatEstado(v.estado_sunat === 'NO_EMITIDO' || v.estado_sunat === 'PENDIENTE' ? 'EMITIDO' : v.estado_sunat);
    setSunatSerie(
      v.serie_correlativo_sunat ||
        (v.tipo_comprobante === 'FACTURA' ? 'F001-0000343' : 'B001-0000891')
    );
    setEditVentaBancoOp(v.numero_operacion_banco || '');
    setEditVentaPdfUrl(v.pdf_comprobante_url || '');
  };

  const handleSaveVentaUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVenta) return;
    setBusy(true);
    try {
      await apiDatos.actualizarVenta(editingVenta.id, {
        abono_monto: abonoInput && editingVenta.estado_sunat !== 'ANULADO' && sunatEstado !== 'ANULADO'
          ? Number(abonoInput)
          : undefined,
        numero_operacion_banco: editVentaBancoOp.trim(),
        estado_sunat: sunatEstado,
        serie_correlativo_sunat: sunatSerie.trim() || null,
        fecha_emision_sunat:
          sunatEstado === 'EMITIDO' ? new Date().toISOString().slice(0, 10) : editingVenta.fecha_emision_sunat,
        pdf_comprobante_url: editVentaPdfUrl.trim() || null,
      });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      setEditingVenta(null);
      notify('ok', `Cobranza y control SUNAT actualizados para ${editingVenta.codigo_operacion}.`);
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setBusy(true);
    try {
      const fresh = await apiDatos.resetDemo();
      onDbChange(fresh);
      setTcInput(String(fresh.configuracion.tipo_cambio_usd_pen));
      await onRefreshPublic();
      setShowResetConfirm(false);
      notify('ok', 'Base operativa restaurada a los valores iniciales de demostración.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setLoginError(null);
    try {
      const freshDb = await apiDatos.signInAdminWithGoogle();
      onDbChange(freshDb);
      await onAuthenticated();
    } catch (err) {
      setLoginError((err as Error).message || 'No se pudo iniciar sesión con Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    setBusy(true);
    try {
      const res = await apiDatos.addAuthorizedAdmin(newAdminEmail);
      if (db) {
        onDbChange({ ...db, authorized_admins: res.authorized_admins });
      }
      setNewAdminEmail('');
      notify('ok', 'Correo autorizado agregado al equipo del Mini-ERP.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAdminEmail = async (email: string) => {
    setBusy(true);
    try {
      const res = await apiDatos.removeAuthorizedAdmin(email);
      if (db) {
        onDbChange({ ...db, authorized_admins: res.authorized_admins });
      }
      notify('ok', `Acceso revocado para ${email}.`);
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBlogPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiDatos.createBlogPost({
        titulo: blogTitulo,
        categoria: blogCategoria,
        resumen: blogResumen,
        contenido: blogContenido,
        imagen_url: blogImagenUrl.trim() || undefined,
        productos_relacionados: blogRelatedSkus,
        tiempo_lectura: blogTiempo,
      });
      const fresh = await apiDatos.getErpBootstrap();
      if (blogDestacado && fresh.blog_posts[0]) {
        await apiDatos.updateBlogPost(fresh.blog_posts[0].id, { destacado: true });
        onDbChange(await apiDatos.getErpBootstrap());
      } else {
        onDbChange(fresh);
      }
      await onRefreshPublic();
      setBlogTitulo('');
      setBlogResumen('');
      setBlogContenido('');
      setBlogImagenUrl('');
      setBlogRelatedSkus([]);
      setBlogDestacado(false);
      notify('ok', 'Artículo publicado en el Blog Técnico y sincronizado con el catálogo.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBlogPost = async (id: number, publicado: boolean) => {
    try {
      await apiDatos.toggleBlogPost(id, publicado);
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      notify('ok', 'Estado de publicación del artículo actualizado.');
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleSaveBlogMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlogId) return;
    setBusy(true);
    try {
      await apiDatos.updateBlogPost(editingBlogId, {
        imagen_url: editBlogImagen.trim() || undefined,
        productos_relacionados: editBlogSkus,
        destacado: editBlogDestacado,
      });
      const fresh = await apiDatos.getErpBootstrap();
      onDbChange(fresh);
      await onRefreshPublic();
      setEditingBlogId(null);
      notify('ok', 'Imagen y productos sugeridos del artículo actualizados.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!db) {
    return (
      <div className="max-w-md mx-auto my-14 px-4">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Acceso Privado Mini-ERP</h1>
              <p className="text-xs text-slate-500">
                Zona protegida para inventario, cobranzas y facturación SUNAT
              </p>
            </div>
          </div>

          {loginError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
              {loginError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5c1.617 0 3.068.556 4.212 1.648l3.156-3.156C17.456 1.71 14.968.625 12 .625 7.31.625 3.257 3.314 1.287 7.232l3.675 2.852C5.833 7.455 8.66 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.273c0-.851-.076-1.669-.218-2.455H12v4.642h6.439a5.505 5.505 0 01-2.388 3.613l3.654 2.838c2.138-1.97 3.385-4.872 3.385-8.638z"
                />
                <path
                  fill="#FBBC05"
                  d="M4.962 14.916A7.018 7.018 0 014.595 12c0-1.011.175-1.994.367-2.916L1.287 6.232A11.356 11.356 0 000 12c0 1.844.442 3.59 1.287 5.768l3.675-2.852z"
                />
                <path
                  fill="#34A853"
                  d="M12 23.375c3.24 0 5.957-1.074 7.943-2.912l-3.654-2.838c-1.074.72-2.448 1.145-4.289 1.145-3.34 0-6.167-2.455-7.038-5.736l-3.675 2.852C3.257 20.686 7.31 23.375 12 23.375z"
                />
              </svg>
              <span>{busy ? 'Verificando cuenta...' : 'Ingresar con Google'}</span>
            </button>
            <p className="text-[11px] text-slate-500 text-center leading-relaxed">
              Inicia sesión con tu cuenta Google autorizada. El primer acceso queda registrado como
              administrador principal del sistema.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={onExitAdmin}
              className="text-left text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ← Volver al catálogo público
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Sidebar Navigation (240px desktop) */}
        <aside className="w-full lg:w-60 shrink-0 bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="px-2 pb-3 border-b border-slate-100">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Mini-ERP Privado
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">Operaciones Sergel</div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                ['resumen', 'Resumen y T.C.', Settings],
                ['cms', 'Contenido Web (CMS)', Globe],
                ['catalogo', 'Catálogo y Precios', Package],
                ['kardex', 'Inventario y Kardex', ArrowLeftRight],
                ['ventas', 'Ventas, Cobro y SUNAT', ShoppingCart],
                ['blog', 'Blog Técnico', BookOpen],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              disabled={busy}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restaurar datos demo</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiDatos.logoutAdmin();
                onDbChange(null);
              }}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Cerrar sesión ERP</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {feedback && (
            <div
              role="status"
              className={`px-4 py-3 rounded-lg border text-sm font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Inventario Valorizado (Costo)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatUsd(kpis.valorStockUsd)}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                {formatPen(kpis.valorStockUsd, tc)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Alertas Stock Mínimo</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {kpis.bajoStock} SKUs
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Reposición requerida</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Cuentas por Cobrar</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatPenRaw(kpis.porCobrarPen)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Saldo pendiente crédito</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Pendientes Emisión SUNAT</div>
              <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                {kpis.sunatPendientes} comprobantes
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Por asignar serie y correlativo</div>
            </div>
          </div>

          {/* TAB 1: Resumen, Global Exchange Rate & Team Access */}
          {activeTab === 'resumen' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Parámetros Globales y Tipo de Cambio Diario
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Al actualizar el tipo de cambio (USD → PEN), los precios en soles del catálogo
                    público y cotizador WhatsApp se recalculan automáticamente.
                  </p>
                </div>

                <form onSubmit={handleSaveConfig} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tipo de Cambio Oficial (USD → PEN)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="2.5"
                      max="10"
                      value={tcInput}
                      onChange={(e) => setTcInput(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      WhatsApp Receptor de Cotizaciones
                    </label>
                    <input
                      type="text"
                      value={waInput}
                      onChange={(e) => setWaInput(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Margen Comercial Mínimo (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="80"
                      value={margenInput}
                      onChange={(e) => setMargenInput(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                  <div className="md:col-span-3 flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-500 font-mono">
                      Última modificación: {new Date(db.configuracion.updated_at).toLocaleString('es-PE')}
                    </span>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2.5 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                    >
                      Guardar y Actualizar Catálogo
                    </button>
                  </div>
                </form>
              </div>

              {/* Multi-Admin Corporate Email Allowlist */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Correos Autorizados del Equipo
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Agrega cuentas Google corporativas o de otros responsables para acceder al Mini-ERP.
                    </p>
                  </div>
                  {db.current_admin_email && (
                    <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2.5 py-1 rounded">
                      Sesión: {db.current_admin_email}
                    </span>
                  )}
                </div>

                <form onSubmit={handleAddAdminEmail} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="gerencia@sergelperu.com"
                    required
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Autorizar correo</span>
                  </button>
                </form>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {(db.authorized_admins ?? []).map((adm) => {
                    const isSelf =
                      adm.email.toLowerCase() === (db.current_admin_email ?? '').toLowerCase();
                    return (
                      <div
                        key={adm.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-medium text-slate-900">{adm.email}</span>
                          {isSelf && (
                            <span className="ml-2 text-[11px] font-semibold text-sky-700">
                              (Sesión actual)
                            </span>
                          )}
                        </div>
                        {!isSelf && (db.authorized_admins?.length ?? 0) > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdminEmail(adm.email)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Revocar</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Catalogo & Precios */}
          {activeTab === 'catalogo' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Maestro de Productos y Rentabilidad
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Umbral de alerta de margen mínimo: {db.configuracion.margen_minimo_pct}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProductForm(!showProductForm)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showProductForm ? 'Cancelar' : 'Nuevo Equipo / Kit'}</span>
                </button>
              </div>

              {showProductForm && (
                <form
                  onSubmit={handleCreateProducto}
                  className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    type="text"
                    placeholder="SKU (ej. PED-JWM2C)"
                    value={prodSku}
                    onChange={(e) => setProdSku(e.target.value)}
                    required
                    className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Nombre comercial del equipo"
                    value={prodNombre}
                    onChange={(e) => setProdNombre(e.target.value)}
                    required
                    className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  />
                  <select
                    value={prodCategoria}
                    onChange={(e) => setProdCategoria(e.target.value as CategoriaBomba)}
                    className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="Periféricas">Periféricas</option>
                    <option value="Centrífugas">Centrífugas</option>
                    <option value="Sumergibles">Sumergibles</option>
                    <option value="Presión Constante">Presión Constante</option>
                    <option value="Motobombas">Motobombas</option>
                    <option value="Accesorios">Accesorios</option>
                  </select>
                  <select
                    value={prodMarca}
                    onChange={(e) => setProdMarca(e.target.value as MarcaBomba)}
                    className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="Pedrollo">Pedrollo</option>
                    <option value="Hidrostal">Hidrostal</option>
                    <option value="Pentax">Pentax</option>
                    <option value="Leo">Leo</option>
                    <option value="Grundfos">Grundfos</option>
                  </select>
                  <select
                    value={prodVoltaje}
                    onChange={(e) => setProdVoltaje(e.target.value as VoltajeBomba)}
                    className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="Monofásico 220V">Monofásico 220V</option>
                    <option value="Trifásico 220/380V">Trifásico 220/380V</option>
                    <option value="Combustión">Combustión</option>
                    <option value="No aplica">No aplica</option>
                  </select>
                  <input
                    type="number"
                    step="0.25"
                    placeholder="Potencia HP"
                    value={prodHp}
                    onChange={(e) => setProdHp(e.target.value)}
                    className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Costo USD"
                    value={prodCostoUsd}
                    onChange={(e) => setProdCostoUsd(e.target.value)}
                    required
                    className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Precio Venta USD"
                    value={prodPrecioUsd}
                    onChange={(e) => setProdPrecioUsd(e.target.value)}
                    required
                    className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    placeholder="Stock Inicial"
                    value={prodStockInicial}
                    onChange={(e) => setProdStockInicial(e.target.value)}
                    required
                    className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                  <label className="flex items-center gap-2 text-sm text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={prodEsKit}
                      onChange={(e) => setProdEsKit(e.target.checked)}
                    />
                    <span>Es Kit Paquetizado</span>
                  </label>
                  <div className="sm:col-span-2 flex gap-2">
                    <input
                      type="text"
                      placeholder="URL de imagen (Bunny CDN o /uploads/...)"
                      value={prodImagenUrl}
                      onChange={(e) => setProdImagenUrl(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingMedia ? 'Subiendo...' : 'Subir Foto'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadMediaFile(f, 'productos', setProdImagenUrl);
                        }}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    placeholder="URL de Video (Bunny Stream / MP4)"
                    value={prodVideoUrl}
                    onChange={(e) => setProdVideoUrl(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 cursor-pointer"
                  >
                    Guardar Equipo
                  </button>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Equipo</th>
                      <th className="py-3 px-4 text-right">Costo USD</th>
                      <th className="py-3 px-4 text-right">Precio USD</th>
                      <th className="py-3 px-4 text-right">Precio PEN</th>
                      <th className="py-3 px-4 text-right">Margen</th>
                      <th className="py-3 px-4 text-right">Stock</th>
                      <th className="py-3 px-4 text-center">Estado</th>
                      <th className="py-3 px-4 text-right">Media / Editar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {db.productos.map((p) => {
                      const margenPct =
                        p.precio_usd > 0
                          ? ((p.precio_usd - p.costo_usd) / p.precio_usd) * 100
                          : 0;
                      const margenBajo = margenPct < db.configuracion.margen_minimo_pct;
                      const stockBajo = p.stock_actual <= p.stock_minimo;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{p.nombre}</div>
                            <div className="text-xs text-slate-500">
                              {p.marca} · {p.categoria}
                              {p.imagen_url ? ' · Con foto' : ''}
                              {p.video_url ? ' · Con video' : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {p.costo_usd.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                            {p.precio_usd.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatPen(p.precio_usd, tc)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 ${
                                margenBajo ? 'text-amber-700 font-semibold' : 'text-emerald-700'
                              }`}
                            >
                              {margenBajo && <AlertTriangle className="w-3.5 h-3.5" />}
                              {margenPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            <span className={stockBajo ? 'text-rose-700 font-semibold' : 'text-slate-900'}>
                              {p.stock_actual} un.
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleActivo(p)}
                              className={`text-xs font-medium px-2.5 py-1 rounded cursor-pointer ${
                                p.activo
                                  ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {p.activo ? 'Visible' : 'Oculto'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProd(p);
                                setEditProdPrecio(String(p.precio_usd));
                                setEditProdImg(p.imagen_url || '');
                                setEditProdVid(p.video_url || '');
                                setEditProdDesc(p.descripcion);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded cursor-pointer"
                            >
                              Editar / Foto
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Inventario & Kardex */}
          {activeTab === 'kardex' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-4">
                  Registrar Movimiento Físico de Inventario
                </h2>
                <form
                  onSubmit={handleRegistrarMovimiento}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
                >
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Producto / SKU
                    </label>
                    <select
                      value={movProductoId}
                      onChange={(e) => setMovProductoId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {db.productos.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.sku}] {p.nombre} (Saldo: {p.stock_actual})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
                    <select
                      value={movTipo}
                      onChange={(e) => setMovTipo(e.target.value as TipoMovimiento)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="INGRESO">INGRESO (+)</option>
                      <option value="SALIDA">SALIDA (-)</option>
                      <option value="AJUSTE">AJUSTE (=)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {movTipo === 'AJUSTE' ? 'Nuevo Saldo' : 'Cantidad'}
                    </label>
                    <input
                      type="number"
                      min={movTipo === 'AJUSTE' ? 0 : 1}
                      value={movCantidad}
                      onChange={(e) => setMovCantidad(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Guía / Doc. Ref.
                    </label>
                    <input
                      type="text"
                      value={movDoc}
                      onChange={(e) => setMovDoc(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2 px-4 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 cursor-pointer"
                    >
                      Aplicar Kardex
                    </button>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-6">
                    <input
                      type="text"
                      value={movObs}
                      onChange={(e) => setMovObs(e.target.value)}
                      placeholder="Observaciones (ej. Ingreso por importación, merma, inventario físico)"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900">Historial Kardex</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={kardexSearch}
                      onChange={(e) => setKardexSearch(e.target.value)}
                      placeholder="Filtrar SKU o documento..."
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <select
                      value={kardexFilterTipo}
                      onChange={(e) => setKardexFilterTipo(e.target.value as 'TODOS' | TipoMovimiento)}
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="TODOS">Todos los movimientos</option>
                      <option value="INGRESO">INGRESO</option>
                      <option value="SALIDA">SALIDA</option>
                      <option value="AJUSTE">AJUSTE</option>
                    </select>
                    <input
                      type="date"
                      value={kardexDesde}
                      onChange={(e) => setKardexDesde(e.target.value)}
                      aria-label="Fecha desde"
                      title="Fecha desde"
                      className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                    <input
                      type="date"
                      value={kardexHasta}
                      onChange={(e) => setKardexHasta(e.target.value)}
                      aria-label="Fecha hasta"
                      title="Fecha hasta"
                      className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                    {(kardexDesde || kardexHasta || kardexSearch || kardexFilterTipo !== 'TODOS') && (
                      <button
                        type="button"
                        onClick={() => {
                          setKardexSearch('');
                          setKardexFilterTipo('TODOS');
                          setKardexDesde('');
                          setKardexHasta('');
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Fecha</th>
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4">Tipo</th>
                        <th className="py-3 px-4 text-right">Cant.</th>
                        <th className="py-3 px-4 text-right">Saldo</th>
                        <th className="py-3 px-4">Doc. Referencia</th>
                        <th className="py-3 px-4">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMovimientos.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {new Date(m.fecha_movimiento).toLocaleString('es-PE', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-900 whitespace-nowrap">
                            {m.sku}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            <span
                              className={
                                m.tipo_movimiento === 'INGRESO'
                                  ? 'text-emerald-700'
                                  : m.tipo_movimiento === 'SALIDA'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                              }
                            >
                              {m.tipo_movimiento}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {m.cantidad}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {m.stock_resultante}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {m.documento_referencia}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{m.observaciones}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Ventas, Cobranzas y SUNAT */}
          {activeTab === 'ventas' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Operaciones de Venta, Cobranza y Control SUNAT
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Control administrativo de comprobantes emitidos y cuentas por cobrar
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportVentasCsv(db.ventas)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                      <span>Exportar Cierre Contable (CSV)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVentaForm(!showVentaForm)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{showVentaForm ? 'Cerrar' : 'Registrar Venta'}</span>
                    </button>
                  </div>
                </div>

                {showVentaForm && (
                  <form
                    onSubmit={handleRegistrarVenta}
                    className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                  >
                    <input
                      type="text"
                      placeholder="Razón Social o Nombre Completo"
                      value={ventaRazon}
                      onChange={(e) => setVentaRazon(e.target.value)}
                      required
                      className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <select
                      value={ventaTipoDoc}
                      onChange={(e) => setVentaTipoDoc(e.target.value as 'RUC' | 'DNI' | 'CE')}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="RUC">RUC</option>
                      <option value="DNI">DNI</option>
                      <option value="CE">CE</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Número RUC / DNI"
                      value={ventaNumDoc}
                      onChange={(e) => setVentaNumDoc(e.target.value)}
                      required
                      className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                    />
                    <div className="sm:col-span-2 lg:col-span-4 space-y-2 bg-white border border-slate-200 rounded-lg p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Equipos incluidos en la venta
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setVentaItems((prev) => [
                              ...prev,
                              { producto_id: db.productos[0]?.id ?? 1, cantidad: 1 },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar equipo</span>
                        </button>
                      </div>
                      <div className="space-y-2">
                        {ventaItems.map((line, idx) => (
                          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <select
                              value={line.producto_id}
                              onChange={(e) => {
                                const nextId = Number(e.target.value);
                                setVentaItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, producto_id: nextId } : row))
                                );
                              }}
                              className="sm:col-span-9 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                            >
                              {db.productos.map((p) => (
                                <option key={p.id} value={p.id}>
                                  [{p.sku}] {p.nombre} — {formatPen(p.precio_usd, tc)} (Stock: {p.stock_actual})
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min="1"
                              placeholder="Cant."
                              value={line.cantidad}
                              onChange={(e) => {
                                const nextQty = Math.max(1, Math.floor(Number(e.target.value) || 1));
                                setVentaItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, cantidad: nextQty } : row))
                                );
                              }}
                              required
                              className="sm:col-span-2 px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                            />
                            <div className="sm:col-span-1 flex justify-end">
                              {ventaItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVentaItems((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  aria-label="Quitar línea"
                                  className="p-2 text-slate-400 hover:text-rose-700 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <select
                      value={ventaComprobante}
                      onChange={(e) => setVentaComprobante(e.target.value as 'FACTURA' | 'BOLETA')}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="FACTURA">Factura Electrónica</option>
                      <option value="BOLETA">Boleta de Venta</option>
                    </select>
                    <select
                      value={ventaCondicion}
                      onChange={(e) => setVentaCondicion(e.target.value as 'CONTADO' | 'CREDITO')}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="CONTADO">Contado</option>
                      <option value="CREDITO">Crédito</option>
                    </select>
                    {ventaCondicion === 'CREDITO' ? (
                      <input
                        type="number"
                        min="1"
                        placeholder="Días plazo (ej. 15)"
                        value={ventaDias}
                        onChange={(e) => setVentaDias(e.target.value)}
                        className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    ) : (
                      <input
                        type="text"
                        placeholder="N° Operación Bancaria (BCP/Yape)"
                        value={ventaBancoOp}
                        onChange={(e) => setVentaBancoOp(e.target.value)}
                        className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    )}
                    <input
                      type="tel"
                      placeholder="Teléfono / WhatsApp cliente"
                      value={ventaTelefono}
                      onChange={(e) => setVentaTelefono(e.target.value)}
                      className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Dirección de envío / Agencia"
                      value={ventaDireccion}
                      onChange={(e) => setVentaDireccion(e.target.value)}
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 cursor-pointer"
                    >
                      Confirmar Venta
                    </button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Código</th>
                        <th className="py-3 px-4">Cliente</th>
                        <th className="py-3 px-4">Condición</th>
                        <th className="py-3 px-4 text-right">Total PEN</th>
                        <th className="py-3 px-4 text-right">Pagado</th>
                        <th className="py-3 px-4">Cobro</th>
                        <th className="py-3 px-4">SUNAT</th>
                        <th className="py-3 px-4 text-right">Gestión</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {db.ventas.map((v) => {
                        const isOverdue =
                          v.condicion_pago === 'CREDITO' &&
                          v.estado_cobro !== 'PAGADO' &&
                          v.fecha_vencimiento &&
                          v.fecha_vencimiento < new Date().toISOString().slice(0, 10);
                        return (
                          <tr key={v.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                              {v.codigo_operacion}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900">{v.cliente_nombre_razon}</div>
                              <div className="text-xs font-mono text-slate-500">
                                {v.cliente_tipo_doc}: {v.cliente_num_doc}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <div className="font-medium text-slate-900">{v.condicion_pago}</div>
                              {v.fecha_vencimiento && (
                                <div
                                  className={`font-mono ${
                                    isOverdue ? 'text-rose-700 font-semibold' : 'text-slate-500'
                                  }`}
                                >
                                  Vence: {v.fecha_vencimiento} {isOverdue ? '(Vencida)' : ''}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                              {formatPenRaw(v.total_operacion)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {formatPenRaw(v.monto_pagado)}
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold">
                              <span
                                className={
                                  v.estado_cobro === 'PAGADO'
                                    ? 'text-emerald-700'
                                    : v.estado_cobro === 'PARCIAL'
                                      ? 'text-amber-700'
                                      : 'text-rose-700'
                                }
                              >
                                {v.estado_cobro}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <div
                                className={`font-semibold ${
                                  v.estado_sunat === 'EMITIDO'
                                    ? 'text-emerald-700'
                                    : v.estado_sunat === 'ANULADO'
                                      ? 'text-slate-500'
                                      : 'text-amber-700'
                                }`}
                              >
                                {v.estado_sunat}
                              </div>
                              <div className="font-mono text-slate-500">
                                {v.serie_correlativo_sunat || `${v.tipo_comprobante} por emitir`}
                              </div>
                              {v.pdf_comprobante_url && (
                                <a
                                  href={v.pdf_comprobante_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 mt-0.5"
                                >
                                  <span>Ver CDR/PDF</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openVentaEdit(v)}
                                className="px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md cursor-pointer"
                              >
                                Cobro / SUNAT
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Blog Técnico */}
          {activeTab === 'blog' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Publicar Artículo en el Blog Técnico
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cada artículo abre en una página dedicada con su imagen de portada, productos
                    sugeridos para cotizar y artículos relacionados en{' '}
                    <code className="font-mono">/data/catalogo.json</code>.
                  </p>
                </div>
                <form onSubmit={handleCreateBlogPost} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Título del artículo (ej. Cómo elegir bomba para riego por goteo)"
                    value={blogTitulo}
                    onChange={(e) => setBlogTitulo(e.target.value)}
                    required
                    className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Categoría (ej. Guía Técnica)"
                    value={blogCategoria}
                    onChange={(e) => setBlogCategoria(e.target.value)}
                    required
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Resumen breve para la tarjeta del catálogo"
                    value={blogResumen}
                    onChange={(e) => setBlogResumen(e.target.value)}
                    required
                    className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Tiempo de lectura"
                    value={blogTiempo}
                    onChange={(e) => setBlogTiempo(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <div className="md:col-span-3 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="URL de imagen de portada (Bunny.net CDN o /uploads/blog/...)"
                      value={blogImagenUrl}
                      onChange={(e) => setBlogImagenUrl(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingMedia ? 'Subiendo...' : 'Subir Portada'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadMediaFile(f, 'blog', setBlogImagenUrl);
                        }}
                      />
                    </label>
                  </div>
                  <div className="md:col-span-3 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Productos sugeridos para cotizar en este artículo (máx. 3):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {db.productos.map((prod) => {
                        const selected = blogRelatedSkus.includes(prod.sku);
                        return (
                          <button
                            key={prod.sku}
                            type="button"
                            onClick={() =>
                              setBlogRelatedSkus((prev) =>
                                prev.includes(prod.sku)
                                  ? prev.filter((s) => s !== prod.sku)
                                  : prev.length < 3
                                    ? [...prev, prod.sku]
                                    : prev
                              )
                            }
                            className={`px-2.5 py-1 text-xs font-mono rounded-md border cursor-pointer ${
                              selected
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {prod.sku}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Contenido completo del artículo (separe párrafos con salto de línea)..."
                    value={blogContenido}
                    onChange={(e) => setBlogContenido(e.target.value)}
                    required
                    className="md:col-span-3 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <div className="md:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blogDestacado}
                        onChange={(e) => setBlogDestacado(e.target.checked)}
                      />
                      <span>Marcar como artículo destacado (prioridad en “Más relevantes”)</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy || uploadingMedia}
                      className="px-4 py-2 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 cursor-pointer"
                    >
                      Publicar en Blog
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h3 className="text-base font-bold text-slate-900">Publicaciones Registradas</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {(db.blog_posts ?? []).map((post) => (
                    <div
                      key={post.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs text-slate-500 font-mono">
                          {post.categoria} · {post.fecha_publicacion}
                          {post.destacado ? ' · Relevante' : ''}
                          {post.imagen_url ? ' · Con imagen' : ''}
                          {post.productos_relacionados?.length
                            ? ` · SKUs: ${post.productos_relacionados.join(', ')}`
                            : ''}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">
                          {post.titulo}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBlogId(post.id);
                            setEditBlogImagen(post.imagen_url || '');
                            setEditBlogSkus(post.productos_relacionados ?? []);
                            setEditBlogDestacado(Boolean(post.destacado));
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap cursor-pointer"
                        >
                          Imagen / SKUs
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBlogPost(post.id, !post.publicado)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                            post.publicado
                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {post.publicado ? 'Publicado' : 'Borrador'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {editingBlogId && (
                <div
                  ref={blogModalRef}
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    if (e.target === e.currentTarget) setEditingBlogId(null);
                  }}
                  className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 focus:outline-none"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Editar portada y productos sugeridos"
                >
                  <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                    <h3 className="text-base font-bold text-slate-900">
                      Editar Portada y Productos Sugeridos
                    </h3>
                    <form onSubmit={handleSaveBlogMedia} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Imagen de portada (URL Bunny CDN o subida directa)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editBlogImagen}
                            onChange={(e) => setEditBlogImagen(e.target.value)}
                            placeholder="https://sergelperu.b-cdn.net/blog/portada.webp"
                            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                          />
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingMedia ? 'Subiendo...' : 'Subir'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadMediaFile(f, 'blog', setEditBlogImagen);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          SKUs sugeridos en el artículo (máx. 3)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {db.productos.map((prod) => {
                            const selected = editBlogSkus.includes(prod.sku);
                            return (
                              <button
                                key={prod.sku}
                                type="button"
                                onClick={() =>
                                  setEditBlogSkus((prev) =>
                                    prev.includes(prod.sku)
                                      ? prev.filter((s) => s !== prod.sku)
                                      : prev.length < 3
                                        ? [...prev, prod.sku]
                                        : prev
                                  )
                                }
                                className={`px-2 py-1 text-xs font-mono rounded border cursor-pointer ${
                                  selected
                                    ? 'bg-sky-700 text-white border-sky-700'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {prod.sku}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editBlogDestacado}
                          onChange={(e) => setEditBlogDestacado(e.target.checked)}
                        />
                        <span>Marcar como artículo destacado (Más relevante)</span>
                      </label>
                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingBlogId(null)}
                          className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={busy || uploadingMedia}
                          className="px-4 py-2 text-xs font-semibold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: Contenido Web (CMS sin tocar código) */}
          {activeTab === 'cms' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Editor de Página Web (CMS sin código)
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Modifica textos de portada, imagen principal, datos fiscales y canales bancarios.
                  Las imágenes subidas se envían desde el servidor hacia Bunny.net CDN (cuando está
                  configurado) o almacenamiento local de pruebas.
                </p>
              </div>

              <form onSubmit={handleSaveCms} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Etiqueta superior del Hero
                  </label>
                  <input
                    type="text"
                    value={cmsForm.hero_etiqueta}
                    onChange={(e) => setCmsForm({ ...cmsForm, hero_etiqueta: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Titular Principal (Hero H1)
                  </label>
                  <input
                    type="text"
                    value={cmsForm.hero_titulo}
                    onChange={(e) => setCmsForm({ ...cmsForm, hero_titulo: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subtítulo de Portada
                  </label>
                  <textarea
                    rows={2}
                    value={cmsForm.hero_subtitulo}
                    onChange={(e) => setCmsForm({ ...cmsForm, hero_subtitulo: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Imagen Destacada de Portada (opcional — sube a Bunny.net o pega URL)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={cmsForm.hero_imagen_url}
                      onChange={(e) => setCmsForm({ ...cmsForm, hero_imagen_url: e.target.value })}
                      placeholder="https://sergelperu.b-cdn.net/hero/portada.webp"
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingMedia ? 'Subiendo...' : 'Subir Banner'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            handleUploadMediaFile(f, 'hero', (url) =>
                              setCmsForm((prev) => ({ ...prev, hero_imagen_url: url }))
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Razón Social
                  </label>
                  <input
                    type="text"
                    value={cmsForm.razon_social}
                    onChange={(e) => setCmsForm({ ...cmsForm, razon_social: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">RUC</label>
                  <input
                    type="text"
                    value={cmsForm.ruc}
                    onChange={(e) => setCmsForm({ ...cmsForm, ruc: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cuentas Bancarias y Billeteras
                  </label>
                  <input
                    type="text"
                    value={cmsForm.bancos_texto}
                    onChange={(e) => setCmsForm({ ...cmsForm, bancos_texto: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dirección de Almacén / Despachos
                  </label>
                  <input
                    type="text"
                    value={cmsForm.direccion_almacen}
                    onChange={(e) =>
                      setCmsForm({ ...cmsForm, direccion_almacen: e.target.value })
                    }
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Texto de Garantía y Soporte Técnico
                  </label>
                  <input
                    type="text"
                    value={cmsForm.garantia_texto}
                    onChange={(e) => setCmsForm({ ...cmsForm, garantia_texto: e.target.value })}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enlace de Facebook (pie de página · sergel eirl - sistema de bombeo)
                  </label>
                  <input
                    type="url"
                    value={cmsForm.facebook_url ?? ''}
                    onChange={(e) => setCmsForm({ ...cmsForm, facebook_url: e.target.value })}
                    placeholder="https://www.facebook.com/..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 cursor-pointer"
                  >
                    Guardar y Publicar Cambios en la Web
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Modal for Editing Product Photo, Video & Price */}
      {editingProd && (
        <div
          ref={prodModalRef}
          tabIndex={-1}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingProd(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label={`Editar ${editingProd.sku}`}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Editar {editingProd.sku}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{editingProd.nombre}</p>
            </div>

            <form onSubmit={handleSaveProductEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Precio Venta Base (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editProdPrecio}
                  onChange={(e) => setEditProdPrecio(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Imagen del Equipo (URL Bunny CDN o subida directa)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editProdImg}
                    onChange={(e) => setEditProdImg(e.target.value)}
                    placeholder="https://sergelperu.b-cdn.net/productos/bomba.webp"
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingMedia ? 'Subiendo...' : 'Subir'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadMediaFile(f, 'productos', setEditProdImg);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  URL de Video Demostrativo (Bunny Stream Embed / MP4)
                </label>
                <input
                  type="text"
                  value={editProdVid}
                  onChange={(e) => setEditProdVid(e.target.value)}
                  placeholder="https://iframe.mediadelivery.net/embed/... o MP4"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción Comercial
                </label>
                <textarea
                  rows={3}
                  value={editProdDesc}
                  onChange={(e) => setEditProdDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy || uploadingMedia}
                  className="px-4 py-2 text-xs font-semibold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Cobranza Amortization & SUNAT Receipt Assignment */}
      {editingVenta && (
        <div
          ref={ventaModalRef}
          tabIndex={-1}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingVenta(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label={`Gestionar ${editingVenta.codigo_operacion}`}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Gestionar {editingVenta.codigo_operacion}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{editingVenta.cliente_nombre_razon}</p>
            </div>

            <form onSubmit={handleSaveVentaUpdate} className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono tabular-nums flex justify-between">
                <span>Total: {formatPenRaw(editingVenta.total_operacion)}</span>
                <span>Pagado: {formatPenRaw(editingVenta.monto_pagado)}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registrar Abono / Pago en Soles (Opcional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={abonoInput}
                  onChange={(e) => setAbonoInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estado SUNAT
                  </label>
                  <select
                    value={sunatEstado}
                    onChange={(e) => setSunatEstado(e.target.value as OperacionVenta['estado_sunat'])}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="NO_EMITIDO">NO_EMITIDO</option>
                    <option value="PENDIENTE">PENDIENTE</option>
                    <option value="EMITIDO">EMITIDO</option>
                    <option value="ANULADO">ANULADO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Serie y Correlativo
                  </label>
                  <input
                    type="text"
                    value={sunatSerie}
                    onChange={(e) => setSunatSerie(e.target.value)}
                    placeholder="F001-0000343"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    N° Operación Bancaria (BCP / Yape / Plin)
                  </label>
                  <input
                    type="text"
                    value={editVentaBancoOp}
                    onChange={(e) => setEditVentaBancoOp(e.target.value)}
                    placeholder="BCP-44918273"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Comprobante SUNAT (PDF / CDR / XML)
                  </label>
                  <input
                    type="url"
                    value={editVentaPdfUrl}
                    onChange={(e) => setEditVentaPdfUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingVenta(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Demo Reset */}
      {showResetConfirm && (
        <div
          ref={resetModalRef}
          tabIndex={-1}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowResetConfirm(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar restauración demo"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ¿Restaurar base de datos demo?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Esta acción reemplazará los productos, ventas, movimientos de Kardex y artículos
                  actuales por los valores iniciales de demostración. Tu usuario administrador se
                  mantendrá activo.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                disabled={busy}
                className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold bg-rose-700 text-white rounded-lg hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Restaurando...' : 'Sí, restaurar datos demo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
