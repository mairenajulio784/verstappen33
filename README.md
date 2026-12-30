# 🛒 MiNegocio POS

Punto de venta e inventario web/PWA para pequeño negocio, **mobile-first**, en español.
Escanea códigos de barras con la cámara del teléfono, vende por presentaciones (unidad,
media docena, docena, caja) con **descuentos automáticos por volumen**, controla stock e
imprime tickets.

| Capa | Tecnología |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS + vite-plugin-pwa |
| Escaneo | html5-qrcode (cámara trasera) + entrada manual de respaldo |
| Backend | Node.js + Express + TypeScript + zod (validación) |
| BD / ORM | PostgreSQL + Prisma (migraciones + seed) |
| Auth | JWT (Bearer) con roles `ADMIN` y `VENDEDOR` |
| Pruebas | Vitest (lógica de precios) + Supertest (API de ventas contra PostgreSQL real) |

> **Regla de oro del proyecto:** la lógica de precios vive UNA sola vez, en el paquete
> `shared/` (`calcularPrecioLinea`). El backend la usa como **autoridad** al registrar
> ventas (el cliente jamás envía precios) y el frontend para la vista previa del carrito.
> Es imposible que el carrito y el servidor calculen distinto.

---

## 📋 Contenido

1. [Requisitos](#requisitos)
2. [Instalación local](#instalación-local)
3. [Variables de entorno](#variables-de-entorno)
4. [Usuarios del seed](#usuarios-del-seed)
5. [Lógica de precios](#lógica-de-precios) ⭐ leer antes de configurar tramos
6. [Probar en el teléfono (cámara + PWA)](#probar-en-el-teléfono)
7. [Pruebas automatizadas](#pruebas-automatizadas)
8. [API REST](#api-rest)
9. [Modelo de datos](#modelo-de-datos)
10. [Despliegue](#despliegue)
11. [Pendientes (fuera del MVP)](#pendientes-fuera-del-mvp)

---

## Requisitos

- **Node.js ≥ 20** y npm ≥ 10
- **PostgreSQL 14+** — la manera más fácil localmente es Docker (incluido):
  `docker compose up -d db` crea la BD `minegocio` en el puerto 5432.
- Git (para clonar)

## Instalación local

```bash
# 1. Dependencias (instala los 3 workspaces: shared, backend, frontend)
npm install

# 2. Base de datos con Docker (alternativa: tu PostgreSQL local)
docker compose up -d db

# 3. Configura el backend
cd backend
cp .env.example .env
# edita DATABASE_URL y JWT_SECRET (genera uno: ver abajo)

# 4. Migraciones + datos de ejemplo
npm run migrate          # prisma migrate dev (crea las tablas)
npm run seed             # usuarios demo + 4 productos + stock

# 5. Arranca API y frontend juntos (desde la raíz del proyecto)
cd ..
npm run dev              # API en :3000, web en :5173
```

Abre **http://localhost:5173** e inicia sesión:

| Usuario | Email | Contraseña | Rol |
|---|---|---|---|
| Administrador | `admin@minegocio.com` | `admin123` | ADMIN (todo) |
| Vendedora Demo | `vendedor@minegocio.com` | `vendedor123` | VENDEDOR (vender, escanear, consultar) |

> ⚠️ **ANTES DE USAR EN PRODUCCIÓN**: cambia estas contraseñas (el seed las restablece
> cada vez que lo corres, así que hazlo después del último seed), usa un `JWT_SECRET`
> largo y aleatorio, y sirve todo por HTTPS. Ver [Despliegue](#despliegue).

### Comandos útiles

| Comando (raíz) | Qué hace |
|---|---|
| `npm run dev` | API (:3000) + web (:5173) con recarga en caliente |
| `npm run dev:https` | Frontend con HTTPS autofirmado (para probar la cámara desde el teléfono en tu red) |
| `npm run db:up` / `db:down` | Levanta / apaga PostgreSQL con Docker |
| `npm run migrate` | Crea/aplica migraciones (entorno de desarrollo) |
| `npm run seed` | Datos de ejemplo (idempotente) |
| `npm test` | Todas las pruebas: precios + API de ventas |
| `npm run build` | Build de producción del frontend (genera PWA) |

## Variables de entorno

**`backend/.env`** (copia de `backend/.env.example`):

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | ✅ | `postgresql://USUARIO:PASSWORD@HOST:5432/BASE?schema=public` |
| `JWT_SECRET` | ✅ | Secreto para firmar tokens. Genera uno: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | — | Vigencia del token (default `7d`) |
| `PORT` | — | Puerto del backend (default `3000`) |
| `CORS_ORIGIN` | — | Orígenes permitidos separados por coma (default `http://localhost:5173`) |
| `TZ` | — | Zona horaria para "ventas del día" (default del servidor; Nicaragua = `America/Managua`) |

**`frontend/.env`** (copia de `frontend/.env.example`):

| Variable | Descripción |
|---|---|
| `VITE_API_URL` | URL del backend sin barra final, ej. `http://localhost:3000` o `https://mi-api.onrender.com` |

## Lógica de precios

Definida en **`shared/src/pricing.ts`** (función pura y testeada, usada por backend y
frontend). Cálculo **por línea** de venta:

```
unidades_totales   = cantidad_presentacion × factor_unidades
tramo              = tramo ACTIVO con mayor cantidadMinimaUnidades ≤ unidades_totales
                      (modo "volume": su multiplicador aplica a TODAS las unidades de la línea)
precio_unitario    = redondear( base × multiplicador_tramo )     (×1.00 si ningún tramo aplica)
subtotal           = redondear( unidades_totales × precio_unitario )
```

**Ejemplo (producto del seed, precio base C$10.00):** comprar 2 docenas
→ 24 unidades → tramo ≥24 (×0.85) → **C$8.50/unidad → subtotal C$204.00**.

Reglas importantes, tal como fueron especificadas y decididas con el negocio:

1. **Los tramos se evalúan por LÍNEA**, no se acumulan entre líneas del mismo producto ni
   entre productos. Dos líneas de 1 docena (12 uds c/u) aplican ×0.90 cada una (2×108 =
   216), no el tramo de 24. Hay un test que lo garantiza.
2. **Precio manual por presentación** (opcional): si en *Configuración* activas
   "Usar precios manuales" y una presentación tiene precio manual, ese número es un
   **precio por unidad** que **reemplaza al precio base del producto** y **los tramos
   siguen aplicándose sobre él**. Ej.: docena con manual C$9.50, 2 docenas → 9.50×0.85 =
   C$8.08/ud → C$193.92. Si la opción está apagada, los precios manuales se ignoran
   por completo.
3. **Redondeo configurable** (0 o 2 decimales) en Configuración; half-up con corrección
   de error binario (8.075 → 8.08, no 8.07).
4. **Stock insuficiente:** la venta se **rechaza con 409** indicando disponible y
   faltante; el vendedor puede confirmar "Vender de todos modos"
   (`permitirStockNegativo: true`), y el stock queda negativo como alerta visible.
   Nunca se descuenta stock si la venta no se registra completa (transacción).

El desglose (presentación, cantidad, unidades totales, tramo aplicado, precio unitario
aplicado y subtotal) se muestra en el escáner, en el carrito y queda guardado en cada
línea de la venta (snapshots: el ticket histórico nunca cambia aunque edites el producto
después).

## Probar en el teléfono

La cámara del navegador **solo funciona con HTTPS o `localhost`**:

1. **Opción A — red local (desarrollo):** desde la raíz,
   ```bash
   npm run dev:https
   ```
   El frontend sirve HTTPS autofirmado en `https://TU_IP_LOCAL:5173` (se muestra la IP en
   la consola). Ábrelo en el teléfono, acepta la advertencia de certificado, concede el
   permiso de cámara cuando el navegador lo pida (icono 🔒 → Permisos → Cámara) y
   escanea. La API sigue en `http://localhost:3000`; desde el teléfono asegúrate de que
   `VITE_API_URL` apunte a la IP de tu computadora (`http://192.168.x.x:3000`).
2. **Opción B — ya desplegado:** con el frontend en Vercel/Netlify y el backend en
   Render/Railway (todo HTTPS), abre la URL en el teléfono: la cámara funciona directo.

**Instalar como app (PWA):** en Chrome/Edge de Android, menú ⋮ → *"Instalar aplicación"* /
*"Agregar a pantalla de inicio"*; en iOS Safari, botón Compartir → *"Agregar a pantalla
de inicio"*. Se abre a pantalla completa, en vertical, con icono propio. El shell de la
app abre sin conexión; **registrar ventas requiere conexión** (no hay cola offline en el
MVP). Si la sesión está guardada, se mantiene offline.

## Pruebas automatizadas

```bash
npm test
```

- **`shared/tests/pricing.test.ts`** (18 casos): redondeo half-up, selección de tramo,
  caso de aceptación 2 docenas → C$204.00, tramos por línea, cajas configurables,
  precio manual (activado/desactivado/cero), redondeo a 0 decimales, entradas inválidas.
- **`backend/tests/ventas.test.ts`** (20 casos, **contra PostgreSQL real**): el endpoint
  `POST /sales` recalcula precios, descuenta inventario con folio, rechaza stock
  insuficiente (y lo permite con confirmación), valida stock acumulado entre líneas,
  aplica precio manual, exige auth, vendedor solo ve sus ventas, resumen del día.
- **`backend/tests/api.test.ts`** (26 casos): login, búsqueda por código de barras,
  CRUD de productos/presentaciones/tramos, inventario, movimientos, configuración,
  permisos por rol.

Las pruebas del backend usan la base **`minegocio_test`** (no toca tus datos):
configúrala con `TEST_DATABASE_URL` o deja el default
`postgresql://minegocio:minegocio@localhost:5432/minegocio_test` (créala con
`createdb minegocio_test` o inclúyela en tu Docker).

## API REST

Todas las rutas (salvo login y health) exigen `Authorization: Bearer <token>`.
Errores en JSON: `{ "error": "mensaje", "detalles": [...] }`.

| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /auth/login` | — | Login → `{ token, user }` |
| `GET /auth/me` | auth | Usuario del token |
| `GET /products?q=&incluirInactivos=` | auth | Buscar por nombre/SKU/código (admin ve inactivos con flag) |
| `GET /products/:id` | auth | Detalle (presentaciones, tramos, stock) |
| `GET /products/barcode/:code` | auth | **Lookup del escáner** (solo activos) |
| `POST /products` | admin | Crear (genera presentaciones 1/6/12/24 y tramos ≥1/6/12/24 por defecto) |
| `PUT /products/:id` | admin | Editar / activar / desactivar |
| `GET/POST /products/:id/presentations` · `PUT/DELETE …/:pid` | auth / admin | Presentaciones |
| `GET/POST /products/:id/price-tiers` · `PUT/DELETE …/:tid` | auth / admin | Tramos de precio |
| `POST /sales` | auth | Registrar venta (precios recalculados por el servidor) |
| `GET /sales?fecha=` | auth | Historial (vendedor: solo las suyas) |
| `GET /sales/:id` | auth | Detalle/ticket |
| `GET /inventory` | auth | Stock por producto + alertas |
| `GET /inventory/movements?productId=&limit=` | auth | Movimientos |
| `POST /inventory/movements` | admin | Compra (+) o ajuste (±) |
| `GET /reports/summary?fecha=` | admin | Ventas del día, por método de pago, top productos, stock bajo |
| `GET /config` | auth | Configuración del negocio |
| `PUT /config` | admin | Actualizar configuración |
| `GET /health` | — | Healthcheck |

Ejemplo `POST /sales` (los precios NUNCA vienen del cliente):

```json
{
  "items": [
    { "productId": "…", "presentationId": "…", "cantidadPresentacion": 2 }
  ],
  "metodoPago": "EFECTIVO",
  "permitirStockNegativo": false
}
```

## Modelo de datos

`backend/prisma/schema.prisma` (PostgreSQL). El stock actual **no es una columna**: se
deriva de `SUM(InventoryMovement.cantidadUnidades)` con signo (venta = negativo), así el
inventario siempre es auditable y coincide con el historial.

- **User** — id, nombre, email (único), passwordHash, rol (ADMIN/VENDEDOR), activo
- **Product** — id, sku (único), nombre, codigoBarras (único, opcional), unidadBase,
  precioBaseUnidad, stockMinimoUnidades (opcional; null → umbral global), activo
- **Presentation** — id, productId, nombre, factorUnidades, precioManual (opcional),
  activo, orden · única por (producto, nombre)
- **PriceTier** — id, productId, cantidadMinimaUnidades, multiplicadorPrecio, activo ·
  única por (producto, cantidad mínima)
- **Sale** — id, **folio** (`V-000001`, secuencial atómico), fecha, usuarioId, total,
  metodoPago, estado
- **SaleItem** — línea con **snapshots** (nombre del producto, presentación, factor,
  precio base, multiplicador y tramo aplicados) → el ticket histórico no cambia
- **InventoryMovement** — productId, tipo (VENTA/COMPRA/AJUSTE), cantidadUnidades **con
  signo**, referencia (folio/nota), fecha, usuarioId
- **Configuracion** — fila única: nombreNegocio, direccion, telefono, moneda (ISO),
  redondeoDecimales (0|2), usarPrecioManual, stockBajoUmbralDefault
- **Counter** — contador atómico de folios

El seed crea la configuración, los dos usuarios demo y 4 productos: el producto de
aceptación (base C$10, código `123456789`, presentaciones 1/6/12/24, tramos
≥1 ×1.00 / ≥6 ×0.95 / ≥12 ×0.90 / ≥24 ×0.85, stock 100), una bebida, huevos con caja de
30 y un arroz deliberadamente bajo en stock para demostrar la alerta.

## Despliegue (Render + Vercel, con Blueprint)

El repo incluye **`render.yaml`** (Render Blueprint): crea la base de datos PostgreSQL
y la API **automáticamente**, sin configurar comandos a mano.

### 1. Sube el código a GitHub

Crea un repositorio (puede ser **privado**) y sube el contenido de la carpeta del
proyecto (README.md, `backend/`, `frontend/`, `shared/`, `render.yaml`… deben quedar
en la raíz del repo). No subas `.env` (`.gitignore` ya lo excluye si usas git).

### 2. Backend + base de datos en Render

1. [render.com](https://render.com) → regístrate **con GitHub**.
2. Dashboard → **New + → Blueprint** → selecciona el repo → **Apply**.
   El blueprint crea `minegocio-db` (PostgreSQL free) y `minegocio-api` (web service
   free), aplica las migraciones en el build y genera un `JWT_SECRET` aleatorio.
3. Espera a que el estado pase a **Live** (3–5 min). Abre la URL del servicio
   (`https://minegocio-api-xxxx.onrender.com`): debe responder
   `{"ok":true,"mensaje":"API de MiNegocio POS funcionando ✓"}`. Guarda esa URL.
4. Pestaña **Shell** → ejecuta `npm run seed -w backend` → crea usuarios y productos
   de ejemplo (idempotente).
   *Alternativa sin Shell:* copia la *External Database URL* de la base de datos y
   desde tu computadora: `npm install && DATABASE_URL="ESA_URL" npm run seed -w backend`.

### 3. Frontend en Vercel

1. [vercel.com](https://vercel.com) → **Continue with GitHub**.
2. **Add New → Project** → importa el repo.
3. Configura: **Root Directory = `frontend`** (framework Vite autodetectado) y la
   variable de entorno `VITE_API_URL=https://minegocio-api-xxxx.onrender.com`
   (la URL del paso 2.3, **sin barra final**).
4. Deploy → obtienes `https://minegocio-pos-xxxx.vercel.app`.

### 4. Conectar CORS (¡no te lo saltes!)

Render → `minegocio-api` → **Environment** → edita `CORS_ORIGIN` con la URL de
Vercel (sin barra final) → Save. Redespliega solo (~1 min). Sin este paso el login
falla con "Failed to fetch".

### 5. Teléfono

Abre la URL de Vercel, inicia sesión, instala la PWA (Android: ⋮ → *Instalar
aplicación* · iPhone: Compartir → *Agregar a pantalla de inicio*) y prueba el
escáner con **`docs/hoja-pruebas-qr.png`** (QR de los productos del seed).

### Límites del plan gratuito (importante)

- El web service free de Render **se duerme tras 15 min** sin tráfico: la primera
  petición tras un rato de inactividad tarda ~1 min en responder.
- La **base de datos free de Render expira** (~30 días; avisan por correo). Para uso
  diario del negocio, actualiza a un plan de pago (ver [render.com/pricing](https://render.com/pricing)).
- Vercel Hobby es gratis para uso personal, sin expiración.
- Para actualizar la app: sube los cambios a GitHub → Render y Vercel redespliegan solos.

### Configuración manual alternativa (sin blueprint)

Si prefieres crear los servicios a mano en Render: PostgreSQL → New → Postgres (Free);
Web Service → New → Web Service (repo, **sin Root Directory**), con:

- **Build:** `npm install && npx prisma generate --schema backend/prisma/schema.prisma && npx prisma migrate deploy --schema backend/prisma/schema.prisma`
- **Start:** `npx tsx backend/src/index.ts`
- **Health check:** `/health`
- **Env:** `DATABASE_URL` (internal URL), `JWT_SECRET` (aleatorio largo),
  `CORS_ORIGIN`, `TZ=America/Managua`

## Pendientes (fuera del MVP)

- Cancelar/anular ventas con reingreso automático de stock (el enum `CANCELADA` ya existe)
- Gestión de usuarios en la interfaz (crear vendedores, cambiar contraseñas)
- Refresh tokens / revocación de sesiones
- Cola de ventas offline con sincronización (hoy: vender requiere conexión)
- Ticket en PDF además de impresión del navegador
- Devoluciones e intercambios
- Descuentos/cargos manuales por ticket o por línea
- Exportar reportes a CSV/Excel
- Multi-caja / multi-sucursal, corte de caja por turno
- Rate limiting en la API
- Productos a granel (kg con decimales; hoy las cantidades son enteras)
- Copias de seguridad automáticas de la base de datos

## Estructura

```
minegocio-pos/
├─ package.json · docker-compose.yml · README.md
├─ shared/            ★ Lógica de precios compartida (fuente única de verdad)
│  ├─ src/pricing.ts  · types.ts · index.ts
│  └─ tests/pricing.test.ts
├─ backend/
│  ├─ .env.example · prisma/schema.prisma · prisma/seed.ts · prisma/migrations/
│  ├─ src/ (env, app, middleware auth/validate/error, modules auth|products|sales|inventory|reports|config)
│  └─ tests/ (setup, helpers, pricing vía API, ventas, api general)
└─ frontend/
   ├─ .env.example · vite.config.ts (PWA) · vercel.json · scripts/gen-icons.py
   └─ src/ (api, context Auth|Config|Cart, components, pages — 10 pantallas)
```
