# Sergel Perú — Plataforma Comercial y Mini-ERP Hidráulico

Aplicación web comercial y sistema de gestión interno (**Mini-ERP**) para **Sergel Perú**, orientada a la venta B2B/B2C de electrobombas, sistemas hidroneumáticos, presión constante, motobombas y accesorios hidráulicos.

---

## 1. Módulos del sistema

- **Tienda pública (`/`)**: Portada comercial con producto destacado, asistente técnico guiado (*"¿Qué bomba necesito?"*), catálogo destacado, bloque de confianza (RUC, cuentas bancarias, garantía y ubicación en Lima) y artículos técnicos recientes.
- **Catálogo técnico completo (`/catalogo`)**: Buscador por modelo/marca/SKU, filtros técnicos combinados, sincronización en URL, ordenamiento, vista en cuadrícula o lista, asistente técnico integrado, ficha técnica descargable con curva hidráulica (H vs Q) y cotizador directo por WhatsApp.
- **Blog técnico (`/blog` y `/blog/:slug`)**: Guías de ingeniería hidráulica con equipos recomendados enlazados al catálogo.
- **Asesor Técnico Virtual IA**: Chat contextual conectado al catálogo y stock vigente para recomendar equipos reales.
- **Mini-ERP privado (`/admin`)**:
  - **Resumen y T.C.**: Indicadores de inventario y cobranza, actualización de tipo de cambio USD/PEN, WhatsApp de ventas, margen mínimo y gestión de correos Google autorizados.
  - **CMS Web**: Edición de textos de portada, imagen principal y datos institucionales.
  - **Catálogo e Inventario**: Alta y edición de productos, precios, imágenes/videos y control de stock.
  - **Kardex**: Registro de ingresos, egresos y ajustes con filtro por tipo y rango de fechas.
  - **Ventas y Facturación SUNAT**: Registro de ventas multi-ítem con verificación atómica de stock, cobranza/abonos, asignación de serie/correlativo SUNAT, anulación con reversión automática de stock en Kardex y exportación CSV segura para Excel.
  - **Blog**: Publicación y edición de artículos técnicos y SKUs sugeridos.

---

## 2. Arquitectura tecnológica

- **Frontend**: React 19, TypeScript, Vite y Tailwind CSS v4.
- **Backend**: Node.js + Express (`server.ts`) en puerto `3000`.
- **Base de datos**: PostgreSQL (**Neon** vía `DATABASE_URL` con SSL automático o **Google Cloud SQL** vía `SQL_*`) con **Drizzle ORM** (`src/db/schema.ts`, `src/db/repository.ts`).
- **Autenticación**: **Firebase Authentication** (inicio de sesión con Google) + verificación server-side de token con `firebase-admin` y lista de administradores en PostgreSQL (`authorized_admins`).
- **Multimedia**: Integración con **Bunny.net Storage / CDN** (opcional; en su defecto usa almacenamiento local temporal en `data/uploads/`).
- **Pruebas y verificación**: Vitest (`tests/`), TypeScript (`tsc --noEmit`) y `oxlint`.

---

## 3. Variables de entorno

Configure las variables en su entorno de ejecución o secretos del despliegue (consulte `.env.example` como plantilla; nunca suba archivos `.env` con credenciales al repositorio):

| Variable | Uso | Obligatoria |
| --- | --- | --- |
| `GEMINI_API_KEY` | Consultas del Asesor Técnico Virtual IA | Sí (para el asesor IA) |
| `APP_URL` | URL pública base de la aplicación (`https://...`) | Recomendada |
| `DATABASE_URL` | Cadena de conexión PostgreSQL (p. ej. **Neon** con `?sslmode=require`; tiene prioridad sobre `SQL_*`) | Sí (si usa Neon) |
| `SQL_HOST` | Host o socket de conexión a Cloud SQL PostgreSQL (alternativa si no usa `DATABASE_URL`) | Si usa Cloud SQL |
| `SQL_DB_NAME` | Nombre de la base de datos PostgreSQL | Si usa Cloud SQL |
| `SQL_USER` | Usuario de aplicación PostgreSQL | Si usa Cloud SQL |
| `SQL_PASSWORD` | Contraseña del usuario de aplicación PostgreSQL | Si usa Cloud SQL |
| `SQL_ADMIN_USER` | Usuario administrador para sincronizar esquema (`drizzle-kit`) | Solo migraciones |
| `SQL_ADMIN_PASSWORD` | Contraseña del usuario administrador de esquema | Solo migraciones |
| `ADMIN_EMAIL` | Correo(s) Google iniciales autorizados para `/admin`, separados por coma | Opcional |
| `BUNNY_STORAGE_ZONE` | Zona de almacenamiento en Bunny.net | Opcional |
| `BUNNY_STORAGE_API_KEY` | Clave API de escritura de Bunny.net Storage | Opcional |
| `BUNNY_PULL_ZONE_URL` | URL pública del CDN de Bunny.net (`https://...b-cdn.net`) | Opcional |
| `NODE_ENV` | `production` en entornos productivos (deshabilita el reseteo demo) | Sí en producción |

---

## 4. Comandos principales

```bash
# Instalar dependencias
npm install

# Iniciar entorno local de desarrollo (Express + Vite en puerto 3000)
npm run dev

# Verificar tipos TypeScript y reglas de código
npm run lint

# Ejecutar pruebas unitarias automatizadas
npm test

# Compilar artefactos de producción (dist/)
npm run build

# Ejecutar servidor en producción
npm start
```

---

## 5. Acceso al Mini-ERP (`/admin`) y gestión de usuarios

1. Ingrese a `/admin` e inicie sesión con una cuenta de **Google**.
2. **Primer acceso**: Si aún no hay administradores registrados en `authorized_admins` (y `ADMIN_EMAIL` está vacío), el primer usuario en iniciar sesión puede reclamar el acceso inicial como administrador principal.
3. **Múltiples administradores**: Desde la pestaña **Resumen y T.C.**, agregue o revoque correos Gmail o Google Workspace corporativos. Cada usuario accede con su propia cuenta Google sin compartir contraseñas.
4. **Respaldo por variable de entorno**: Si configura `ADMIN_EMAIL="correo1@empresa.com,correo2@empresa.com"`, esas cuentas quedan autorizadas de forma automática al arrancar el acceso protegido.

---

## 6. Operación, multimedia y respaldos (Backups)

### Copias de seguridad de PostgreSQL (Cloud SQL)
- **Copias automáticas**: Mantenga habilitadas las copias de seguridad automáticas diarias y la recuperación a un punto en el tiempo (PITR) desde la consola de Google Cloud SQL de su instancia.
- **Exportación manual**: Antes de cambios mayores de catálogo o inventario, realice una exportación lógica desde Cloud SQL (formato SQL hacia Google Cloud Storage) o con `pg_dump` usando credenciales administrativas autorizadas.
- **Exportación operativa de ventas**: Desde **Mini-ERP → Ventas y Facturación SUNAT → Exportar CSV** puede descargar el historial de ventas en CSV compatible con Excel para archivo contable.

### Archivos multimedia (`/uploads` vs Bunny.net)
- El endpoint protegido `/api/erp/media/upload` valida extensión, tamaño máximo (9 MB) y firma binaria (*magic bytes*) permitiendo solo **JPG, PNG, WebP, MP4 y WebM** (SVG bloqueado por seguridad).
- En despliegues Cloud Run / contenedores efímeros, configure las variables `BUNNY_*` para que las imágenes y videos se almacenen en CDN persistente en lugar del disco local temporal (`data/uploads/`).

### Restauración de datos de demostración
- La acción de restaurar datos demo desde el Mini-ERP exige confirmación explícita y queda **bloqueada automáticamente** cuando `NODE_ENV=production` para evitar pérdidas accidentales de información comercial.

---

## 7. Checklist previo a salida a producción

1. Definir `NODE_ENV=production` y verificar que `GEMINI_API_KEY`, `APP_URL` y credenciales `SQL_*` estén configuradas en secretos del entorno.
2. Confirmar en `/admin` los correos corporativos autorizados en la lista de administradores.
3. Verificar copias de seguridad automáticas activas en la instancia de Cloud SQL.
4. Configurar Bunny.net (`BUNNY_*`) si se subirán imágenes o videos directamente desde el panel.
5. Ejecutar `npm run lint`, `npm test` y `npm run build` sin errores antes de publicar.
