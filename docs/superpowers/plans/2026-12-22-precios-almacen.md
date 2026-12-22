# Precios del almacén: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una app web (PWA) rapidísima, pensada para el teléfono, donde quien atiende el almacén busca cualquier producto y ve su precio y dónde está en el local, y donde la dueña o el trabajador corrigen precios en el momento.

**Architecture:** Sitio estático sin framework ni build (HTML + CSS + módulos ES) servido desde GitHub Pages. Al abrir, carga los ~245 productos de una sola vez desde Supabase (REST, sin SDK), los guarda en `localStorage` y busca 100 % en el navegador, así que cada tecla responde al instante y la app abre aunque no haya señal. Las escrituras pasan por funciones SQL (`save_product`, `delete_product`) que exigen el código del local; la lectura es pública.

**Tech Stack:** HTML/CSS/JS vanilla (ES modules), Supabase (Postgres + PostgREST + Storage, plan gratis), Service Worker, `node:test` (Node 24) para la lógica, GitHub Pages + GitHub Actions.

**Spec:** el pedido del usuario en la conversación del 2026-12-22 (resumido en "Brief" abajo) + archivos del proyecto: `Precios negocio.pdf`, `Distribucion de espacio negocio.JPG`, `Estante *.jpeg`.

## Brief (lo que pidió el usuario)

- Buscador rapidísimo por nombre.
- Precios ordenados por sección del local, igual que en el PDF, visibles desde la página principal.
- Precios editables en la misma página, tanto por quien consulta como por quien administra (proveedores cambian precios).
- Que sea súper rápida; diseñada para teléfono, también usable en un notebook fijo en el local.
- Fotos de productos (sacadas por ellos o encontradas); a futuro, reconocer un producto por foto (fuera de alcance aquí, ver final).
- Intuitiva, bien distribuida, que no se vea "hecha con IA".

## Global Constraints

- Sin frameworks ni dependencias npm en el sitio. `package.json` solo para `"type": "module"` y `"test": "node --test tests/"`.
- Peso de la primera carga (sin contar fuente ni fotos): HTML + CSS + JS ≤ 60 KB sin comprimir. Fuente ≤ 90 KB woff2.
- Todo el texto de la interfaz en español de Chile, oraciones en minúscula inicial normal (sentence case), nada en MAYÚSCULAS.
- Precios en pesos chilenos sin decimales, formato `$1.850` (`Intl.NumberFormat('es-CL', {style:'currency', currency:'CLP'})`).
- Tipos de precio (`unit`): `null` (normal), `'kg'` (se muestra `$8.900 / kg`), `'2x'` (se muestra `2 × $1.000`).
- Ids de sección (fijos, en este orden, que es el del PDF): `estante-1`, `cooler-bebidas`, `estante-2`, `estante-3`, `estante-4`, `pan-ideal`, `confites`, `congelados`, `helados`, `cooler-caja`.
- Objetivos táctiles ≥ 48 px de alto; funciona desde 320 px de ancho; foco de teclado visible; respeta `prefers-reduced-motion`.
- Credenciales: `SUPABASE_URL` y la clave `anon` van en `src/config.js` (son públicas por diseño). El código del local (PIN) **nunca** va al repo; solo su hash en la base. PIN de al menos 6 caracteres.
- Crear la cuenta de Supabase, el repo público de GitHub y descargar la fuente son pasos que confirma el usuario (ver tareas 2 y 9).

## Diseño (tokens de frontend-design)

Tema: almacén de barrio chileno. Lo memorable es **el plano del local** (dónde está cada cosa) y **la etiqueta de precio** grande; todo lo demás es sobrio.

- Color (sacado de las fotos del local):
  - `--muro: #F3F4F1` (muro de ladrillo blanqueado, fondo)
  - `--estante: #2E5E4E` (verde de las repisas metálicas: encabezados, botones, zonas del plano)
  - `--tinta: #1E3A30` (texto; verde repisa oscuro en vez de negro)
  - `--etiqueta: #FFE14D` (amarillo de etiqueta de precio: precio grande, zona activa del plano, coincidencia de búsqueda)
  - `--carton: #D8C3A0` (piso del plano, separadores suaves)
  - `--rojo: #B8321F` (solo errores y borrar)
- Tipografía: una sola familia, **Archivo** variable (ejes `wght` y `wdth`), woff2 subconjunto latin, autoalojada en `fonts/archivo.woff2`, `font-display: swap`.
  - Nombres de producto: 400, `wdth 100`, 17 px / 1.3.
  - Precios: 800, `wdth 62`, `font-variant-numeric: tabular-nums`; 26 px en listas, 72 px en la ficha.
  - Títulos de sección: 700, `wdth 75`, 22 px.
- Sin tarjetas con sombra repetidas, sin degradados, sin emojis, sin "→" en botones. Filas separadas por una línea `--carton`. Un solo radio (6 px) solo para hojas y botones.
- Movimiento: solo la hoja de producto que sube (180 ms) y el toast; nada más se anima.

Layout teléfono (inicio y búsqueda):

```
┌─────────────────────────────┐
│ [ Buscar producto…        ] │  ← fijo arriba
├─────────────────────────────┤
│  plano del local (SVG)      │  ← tocar una zona salta a su sección
│  ┌──┐         ┌──┐          │
│  └──┘  …      └──┘          │
├─────────────────────────────┤
│ Estante 1                   │  ← título sticky
│ Killer               $2.850 │
│ Arom                 $1.750 │
│ …                           │
└─────────────────────────────┘
Escribiendo: el plano se oculta, solo resultados planos:
│ Jabón popeye         $1.550 │
│ Estante 1                   │  ← ubicación en gris bajo el nombre
```

Layout escritorio (≥ 1024 px): búsqueda arriba a lo ancho; columna izquierda fija de 380 px con el plano y la lista de secciones; derecha, la lista de productos. Ficha de producto como diálogo centrado de 440 px.

Ficha de producto (hoja inferior en teléfono): nombre, precio grande sobre etiqueta amarilla, "Estante 2" en una línea y "Precio actualizado hace 3 días" debajo (sin unir con puntos medios), mini plano con la zona marcada, foto si hay, botón "Cambiar precio".

## Review Focus

1. **Sin señal en el mostrador:** la app debe abrir y mostrar los últimos precios guardados; un guardado fallido no pierde lo escrito y dice que no se guardó. → test de `loadCatalog` (tarea 4) y de `saveProduct` sin red (tarea 4).
2. **Precio escrito "a la chilena"** (`1.850`, `$1850`, ` 1850 `) debe entenderse como 1850; vacío, negativo, letras o decimales se rechazan. → tests de `parsePriceInput` (tarea 3).
3. **Búsqueda con tildes, ñ, mayúsculas, plurales y espacios de más** (`JABON`, `champinon`, `galletas`, `  coca   2l `). → tests de `search` (tarea 3).
4. **Código del local incorrecto u olvidado:** se avisa "Código incorrecto", se borra el guardado y se vuelve a pedir; nunca se guarda a medias. → test de `saveProduct` con `bad-pin` (tarea 4).
5. **Primera apertura sin caché y sin red, o proyecto Supabase pausado:** mensaje claro con botón "Reintentar", no pantalla en blanco. → test de `loadCatalog` sin caché (tarea 4) + workflow keepalive (tarea 9).

---

### Task 1: Proyecto y datos desde el PDF

**Files:**
- Create: `package.json`, `.gitignore`, `data/precios.txt`, `scripts/parse-prices.mjs`, `supabase/seed.sql` (generado)
- Test: `tests/parse-prices.test.mjs`

**Interfaces:**
- Produces: `parsePriceText(text: string) -> { products: Array<{name: string, price: number, unit: null|'kg'|'2x', section: string, tags: string}>, errors: string[] }` y `toSeedSql(products) -> string`, exportadas desde `scripts/parse-prices.mjs`. Ejecutado como CLI: `node scripts/parse-prices.mjs data/precios.txt > supabase/seed.sql`.

- [ ] **Step 1: Inicializar repo y extraer texto**

```bash
git init
pdftotext -enc UTF-8 -layout "Precios negocio.pdf" data/precios.txt
```
Luego en `data/precios.txt` corregir el typo `Chocló 500 g` → `Choclo 500 g`. `.gitignore`: `node_modules/`, `*.mp4`. Los JPG/PDF originales sí se versionan (son la fuente).

- [ ] **Step 2: Escribir tests que fallan** (`tests/parse-prices.test.mjs`)

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePriceText, toSeedSql } from '../scripts/parse-prices.mjs';

test('líneas sueltas', () => {
  const { products, errors } = parsePriceText(
    'Precios\n\nEstante 1\nKiller 2850\nBolsas de basura 70 x 90 1350\n\f\n' +
    'Cooler congelados caja\nHamburguesas superbeef 2 x 1000\nCooler caja\nJamonada receta del abuelo 8900 kg\nYogurt 1+1 890');
  assert.deepEqual(errors, []);
  assert.deepEqual(products.map(p => [p.name, p.price, p.unit, p.section]), [
    ['Killer', 2850, null, 'estante-1'],
    ['Bolsas de basura 70 x 90', 1350, null, 'estante-1'],
    ['Hamburguesas superbeef', 1000, '2x', 'congelados'],
    ['Jamonada receta del abuelo', 8900, 'kg', 'cooler-caja'],
    ['Yogurt 1+1', 890, null, 'cooler-caja'],
  ]);
  assert.match(products[0].tags, /insecticida/);
});

test('línea sin precio que no es sección es error', () => {
  assert.deepEqual(parsePriceText('Estante 1\nCosa rara').errors, ['Cosa rara']);
});

test('PDF real: 245 productos, 10 secciones, sin errores', () => {
  const { products, errors } = parsePriceText(readFileSync('data/precios.txt', 'utf8'));
  assert.deepEqual(errors, []);
  assert.equal(products.length, 245);
  const count = s => products.filter(p => p.section === s).length;
  assert.deepEqual(
    ['estante-1','cooler-bebidas','estante-2','estante-3','estante-4','pan-ideal','confites','congelados','helados','cooler-caja'].map(count),
    [42, 29, 51, 25, 13, 9, 16, 31, 10, 19]);
});

test('SQL escapa comillas', () => {
  assert.match(toSeedSql([{ name: "D'Onofrio", price: 1, unit: null, section: 'confites', tags: '' }]), /'D''Onofrio'/);
});
```

- [ ] **Step 3: Correr y ver que fallan**

Run: `node --test tests/` → FAIL (módulo no existe).

- [ ] **Step 4: Implementar `scripts/parse-prices.mjs`**

Recorrer líneas (`trim()`, ignorar vacías, `\f` y la línea `Precios`). Si la línea es una cabecera exacta de este mapa, cambia la sección:
`{'Estante 1':'estante-1','Cooler bebidas coca cola':'cooler-bebidas','Estante 2':'estante-2','Estante 3':'estante-3','Estante 4':'estante-4','Stand pan ideal':'pan-ideal','Estante confites':'confites','Cooler congelados caja':'congelados','Cooler helados':'helados','Cooler caja':'cooler-caja'}`.
Si no, regex `/^(.+?)\s+(2 x )?(\d{2,6})( kg)?$/` → name, `'2x'`, price, `'kg'`; si no calza, va a `errors`.
`TAGS` (por nombre exacto, palabras para gente que no conoce la marca): Killer `insecticida mata moscas zancudos`; Arom, Poett `desodorante ambiental aromatizante`; Confort, Noble `papel higienico`; Nova grande, Nova 3 rollos `toalla de papel absorbente`; Soft, Fuzol suavizante `suavizante ropa`; Detergente Bio 2.5kg, Omo 800g, Omo 400g, Ariel `detergente ropa polvo`; Clorinda grande, Clorogel igenix `cloro`; Lava loza Win, Lava loza quix `lavaloza detergente platos`; Monster, Redbull grande, Redbull chica, Score, Rockstar `energetica`; Gatorade 1L, Gatorade 700 ml, Powerade `isotonica deportiva`; Cachantun 600 ml, Cachantun 1600 ml, Vital 1600 ml `agua mineral`; Maruchan, Mr noodles `fideos instantaneos sopa`; Lysoform 360 g `desinfectante aerosol`; Pinguino, Manqueque, Rayita `queque pastel`. El resto `''`.
`toSeedSql`: `delete from products;` + un `insert into products (name, price, unit, section, tags) values (...),(...);` con `'` → `''` y `null` sin comillas. Si se ejecuta como CLI (`import.meta.url === pathToFileURL(process.argv[1]).href`), lee el archivo de `argv[2]`, sale con código 1 si hay `errors` y escribe el SQL en stdout.

- [ ] **Step 5: Tests pasan y generar seed**

Run: `node --test tests/` → PASS. Luego `node scripts/parse-prices.mjs data/precios.txt > supabase/seed.sql` (debe tener 245 tuplas).

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: extraer precios del PDF a seed SQL"`

---

### Task 2: Base de datos en Supabase

**Files:**
- Create: `supabase/schema.sql`, `supabase/README.md` (pasos para el usuario), `src/config.js`

**Interfaces:**
- Produces (HTTP, usadas por la tarea 4):
  - `GET {URL}/rest/v1/products?select=*&order=section,name` → `Product[]`
  - `POST {URL}/rest/v1/rpc/save_product` body `{pin: string, p: {id?, name, price, unit, section, tags, image_url}}` → `Product` (fila guardada)
  - `POST {URL}/rest/v1/rpc/delete_product` body `{pin: string, product_id: number}` → `null`
  - PIN incorrecto: HTTP 4xx con JSON `{"code":"28P01","message":"codigo_incorrecto"}`.
  - `POST {URL}/storage/v1/object/fotos/p/{uuid}.jpg` (Content-Type `image/jpeg`) → 200; URL pública `{URL}/storage/v1/object/public/fotos/p/{uuid}.jpg`.
- `Product = {id: number, name: string, price: number, unit: null|'kg'|'2x', section: string, tags: string, image_url: string|null, updated_at: string(ISO)}`
- `src/config.js` exporta `SUPABASE_URL`, `SUPABASE_ANON_KEY`.

- [ ] **Step 1: Paso del usuario (no lo hace el agente):** crear cuenta y proyecto gratis en supabase.com (región São Paulo), y pasar al agente la Project URL y la anon key. Documentarlo en `supabase/README.md` junto con los pasos 3–4.

- [ ] **Step 2: Escribir `supabase/schema.sql`**

- `create extension if not exists pgcrypto;`
- Tabla `products`: `id bigint generated always as identity primary key`, `name text not null check (length(trim(name)) > 0)`, `price integer not null check (price >= 0 and price <= 1000000)`, `unit text check (unit in ('kg','2x'))`, `section text not null check (section in (<los 10 ids>))`, `tags text not null default ''`, `image_url text`, `updated_at timestamptz not null default now()`.
- RLS activado en `products`; única política: `select` para `anon` `using (true)`.
- Tabla `app_secret (id int primary key default 1 check (id = 1), pin_hash text not null)`, RLS activado **sin** políticas.
- `save_product(pin text, p jsonb) returns products`, `language plpgsql security definer set search_path = public, extensions`: si `crypt(pin, pin_hash) <> pin_hash` → `perform pg_sleep(0.5); raise exception 'codigo_incorrecto' using errcode = '28P01';`. Si `p->>'id'` es null hace `insert`, si no `update ... where id = (p->>'id')::bigint` cambiando **solo las claves presentes** en `p` (`case when p ? 'unit' then p->>'unit' else unit end`, igual para cada columna), porque la tarea 8 envía solo `{id, image_url}`; siempre `updated_at = now()`; `returning *`.
- `delete_product(pin text, product_id bigint) returns void`, misma verificación.
- `revoke all on app_secret from anon, authenticated; grant execute on function save_product, delete_product to anon;`
- Storage: `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('fotos','fotos', true, 307200, array['image/jpeg'])`; política `insert` en `storage.objects` para `anon` con `bucket_id = 'fotos'` (sin update ni delete).

- [ ] **Step 3: Paso del usuario:** en SQL Editor de Supabase pegar `schema.sql`, luego `supabase/seed.sql`, luego `insert into app_secret (pin_hash) values (crypt('<SU CÓDIGO>', gen_salt('bf')));` con el código que elija (≥ 6 caracteres, no se guarda en el repo).

- [ ] **Step 4: Verificar con curl**

```bash
curl -s "$URL/rest/v1/products?select=id&limit=1000" -H "apikey: $KEY" | grep -o '"id"' | wc -l   # 245
curl -s -X POST "$URL/rest/v1/rpc/save_product" -H "apikey: $KEY" -H "Content-Type: application/json" -d '{"pin":"malo","p":{"id":1,"name":"x","price":1,"section":"estante-1","tags":""}}'   # contiene 28P01
curl -s -X PATCH "$URL/rest/v1/products?id=eq.1" -H "apikey: $KEY" -H "Content-Type: application/json" -d '{"price":1}'   # no modifica nada (RLS)
```
Con el código correcto (lo escribe el usuario), `save_product` devuelve la fila con `updated_at` nuevo; dejar el precio como estaba.

- [ ] **Step 5: Commit** — `git add supabase src/config.js && git commit -m "feat: esquema Supabase con edición protegida por código"`

---

### Task 3: Formato de precios y búsqueda

**Files:**
- Create: `src/format.js`, `src/search.js`
- Test: `tests/format.test.mjs`, `tests/search.test.mjs`

**Interfaces:**
- Produces:
  - `formatPrice(price: number, unit: null|'kg'|'2x') -> string`
  - `parsePriceInput(text: string) -> number|null` (entero ≥ 0 o `null` si no es válido)
  - `timeAgo(iso: string, now?: Date) -> string`
  - `normalize(s: string) -> string` (minúsculas, sin tildes vía `NFD` + quitar `\p{M}`, espacios colapsados, trim)
  - `buildIndex(products: Product[], sectionName: (id) => string) -> IndexEntry[]`
  - `search(index: IndexEntry[], query: string, limit = 60) -> Product[]`

- [ ] **Step 1: Tests que fallan**

```js
// tests/format.test.mjs
assert.equal(formatPrice(1850, null), '$1.850');
assert.equal(formatPrice(100, null), '$100');
assert.equal(formatPrice(8900, 'kg'), '$8.900 / kg');
assert.equal(formatPrice(1000, '2x'), '2 × $1.000');
for (const [s, n] of [['1850', 1850], ['1.850', 1850], ['$1.850', 1850], [' 1850 ', 1850], ['0', 0]]) assert.equal(parsePriceInput(s), n);
for (const s of ['', '  ', '-50', 'abc', '18,50', '1.85', '1.85.0x']) assert.equal(parsePriceInput(s), null);
const now = new Date('2026-12-22T12:00:00Z');
assert.equal(timeAgo('2026-12-22T08:00:00Z', now), 'hoy');
assert.equal(timeAgo('2026-12-21T08:00:00Z', now), 'ayer');
assert.equal(timeAgo('2026-12-19T08:00:00Z', now), 'hace 3 días');
```

```js
// tests/search.test.mjs — fixture: productos reales de data/precios.txt vía parsePriceText (tarea 1), con id = índice
const index = buildIndex(products, sectionName); // sectionName de src/sections.js no existe aún: usar un mapa local id→nombre con los nombres de la tarea 5
const names = q => search(index, q).map(p => p.name);
assert.equal(normalize('  Jabón   LÍQUIDO '), 'jabon liquido');
assert.deepEqual(names('jabon'), ['Jabón líquido ballerina', 'Jabón popeye']);
assert.equal(names('champinon').length, 2);
assert.deepEqual(names('  coca   2l '), ['Bebida retornable coca cola 2L']);
assert.ok(names('galletas').includes('Galleta soda grande'));       // plural
assert.ok(names('papel higienico').includes('Confort'));           // tags
assert.ok(names('pan').slice(0, 3).every(n => n.startsWith('Pan')));// empieza-con primero
assert.equal(names('helados').length >= 10, true);                 // nombre de sección
assert.deepEqual(names(''), []);
assert.deepEqual(names('zzzz'), []);
```

- [ ] **Step 2: Correr** `node --test tests/` → FAIL.

- [ ] **Step 3: Implementar**

`parsePriceInput`: quitar espacios y `$`; aceptar `/^\d{1,7}$/` o `/^\d{1,3}(\.\d{3})+$/` (puntos solo como miles), luego quitar puntos. `timeAgo`: diferencia en días calendario (America/Santiago no importa a esta escala: usar fechas UTC), `Intl.RelativeTimeFormat('es', {numeric: 'auto'})` → "hoy", "ayer", "hace 3 días"; ≥ 60 días en meses.
`buildIndex` guarda por producto `{p, name: normalize(p.name), hay: normalize(p.name + ' ' + p.tags + ' ' + sectionName(p.section))}`.
`search`: tokens del query normalizado; a cada token de más de 3 letras que termine en `s` se le quita (`galletas`→`galleta`, `pilas`→`pila`). Un producto calza si **todos** los tokens son subcadena de `hay`. Puntaje: 0 si `name` empieza con el primer token, 1 si alguna palabra de `name` empieza con él, 2 si no; desempate alfabético `localeCompare('es')`.

- [ ] **Step 4: Correr** `node --test tests/` → PASS. Medir: `search` sobre los 245 productos < 2 ms (agregar un test con `performance.now()` sobre 100 búsquedas < 200 ms).

- [ ] **Step 5: Commit** — `feat: formato de precios y búsqueda tolerante a tildes`

---

### Task 4: Conexión con Supabase y caché local

**Files:**
- Create: `src/api.js`, `src/store.js`
- Test: `tests/api.test.mjs`, `tests/store.test.mjs`

**Interfaces:**
- Consumes: endpoints y `Product` de la tarea 2; `src/config.js`.
- Produces:
  - `fetchProducts() -> Promise<Product[]>`
  - `saveProduct(pin: string, p: Partial<Product>) -> Promise<Product>`
  - `deleteProduct(pin: string, id: number) -> Promise<void>`
  - `uploadPhoto(blob: Blob) -> Promise<string>` (URL pública)
  - Errores: `Error('offline')` si `fetch` lanza; `Error('bad-pin')` si la respuesta trae `code === '28P01'`; `Error('server')` para otro no-2xx.
  - `loadCatalog({ fetchProducts, storage }) -> Promise<{products: Product[], stale: boolean}>`: si la red responde, guarda `{at, products}` en `storage['precios-v1']` y devuelve `stale: false`; si falla y hay caché, devuelve la caché con `stale: true`; si falla sin caché, relanza el error.
  - `cacheProducts(storage, products) -> void` (para actualizar la caché tras editar).

- [ ] **Step 1: Tests que fallan** (stub de `globalThis.fetch`; `memStorage()` = objeto con `getItem/setItem` sobre un `Map`; `P1` = un `Product` cualquiera)

```js
globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ code: '28P01', message: 'codigo_incorrecto' }) });
await assert.rejects(saveProduct('x', { id: 1, price: 5 }), { message: 'bad-pin' });
globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
await assert.rejects(saveProduct('x', { id: 1, price: 5 }), { message: 'offline' });

const storage = memStorage();
const ok = await loadCatalog({ fetchProducts: async () => [P1], storage });
assert.deepEqual(ok, { products: [P1], stale: false });
const cached = await loadCatalog({ fetchProducts: async () => { throw new Error('offline'); }, storage });
assert.deepEqual(cached, { products: [P1], stale: true });
await assert.rejects(loadCatalog({ fetchProducts: async () => { throw new Error('offline'); }, storage: memStorage() }), { message: 'offline' });
```

- [ ] **Step 2: Correr** → FAIL. **Step 3:** implementar con `fetch` y headers `apikey` + `Authorization: Bearer <anon>`; `uploadPhoto` sube a `p/${crypto.randomUUID()}.jpg`. **Step 4:** correr → PASS.

- [ ] **Step 5: Commit** — `feat: cliente Supabase y caché offline`

---

### Task 5: Secciones y plano del local

**Files:**
- Create: `src/sections.js`, `src/map.js`
- Test: `tests/map.test.mjs`

**Interfaces:**
- Produces:
  - `SECTIONS: Array<{id: string, name: string, zone: {x,y,w,h}}>` en el orden de Global Constraints.
  - `sectionName(id: string) -> string`
  - `renderMap(activeId: string|null, {interactive: boolean}) -> string` (SVG; cada zona de sección es `<rect data-section="id">`, la activa con el atributo `style="fill:var(--etiqueta)"` escrito después de `data-section`; si `interactive`, cada zona va dentro de `<a href="#sec-{id}">` con `aria-label` = nombre).

- [ ] **Step 1: Datos.** Nombres visibles: Estante 1, Cooler bebidas, Estante 2, Estante 3, Estante 4, Stand Pan Ideal, Estante confites, Cooler congelados, Cooler helados, Cooler caja. Zonas sacadas de `Distribucion de espacio negocio.JPG` (viewBox `20 0 720 830`):
estante-1 `330,392,22,226` · congelados `352,400,48,95` · helados `352,495,48,120` · pan-ideal `330,263,78,124` · estante-3 `330,5,36,160` · estante-4 `680,5,40,155` · cooler-caja `458,163,262,72` · confites `462,175,110,55` (se dibuja encima de cooler-caja) · estante-2 `686,240,34,168` · cooler-bebidas `654,448,66,168`.
Zonas sin precios, dibujadas en gris sin enlace: Cooler (`368,5,38,155`), Cooler (`638,5,38,142`), Carbón (`218,626,156,54`), Frutas y verduras (`88,738,288,88`), Comida de perro y gato (`650,645,72,140`). Muros: sala `330,5,390,613`, frente `30,620,698,208`; textos "Entrada" en (500,612) y (525,818).
Supuesto a confirmar con el usuario: "Cooler congelados caja" es el cooler junto al Estante 1 (la foto del Estante 1 muestra pizzas congeladas debajo).

- [ ] **Step 2: Test que falla**

```js
assert.equal(SECTIONS.length, 10);
const svg = renderMap('estante-2', { interactive: true });
assert.equal((svg.match(/data-section=/g) || []).length, 10);
assert.match(svg, /data-section="estante-2"[^>]*etiqueta/);
assert.match(svg, /href="#sec-helados"/);
assert.doesNotMatch(renderMap(null, { interactive: false }), /<a /);
```

- [ ] **Step 3–4:** implementar, correr → PASS. Las etiquetas de texto de zonas angostas van rotadas -90° como en el plano original.

- [ ] **Step 5: Commit** — `feat: plano del local en SVG`

---

### Task 6: Interfaz: inicio, búsqueda y ficha

**Files:**
- Create: `index.html`, `styles.css`, `src/app.js`, `fonts/archivo.woff2`

**Interfaces:**
- Consumes: todo lo de las tareas 3–5.
- Produces: `index.html` con `<input id="q">`, `<main id="list">`, `<dialog id="sheet">`, `<div id="toast" role="status">`; `app.js` expone internamente `openProduct(id)` y `render()` que la tarea 7 extiende.

- [ ] **Step 1: Fuente.** Con OK del usuario, descargar de Google Fonts (licencia OFL) el woff2 latin de Archivo variable (`wght 100..900`, `wdth 62..125`) a `fonts/archivo.woff2`; `@font-face` con `font-display: swap` y `<link rel="preload" as="font" crossorigin>`.

- [ ] **Step 2: `index.html` + `styles.css`** según la sección Diseño. Buscador: `type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"`, placeholder `Buscar producto (ej: confort, coca 2l, pan)`. `autofocus` solo si `matchMedia('(pointer: fine)')`. Atajo `/` enfoca la búsqueda y `Esc` la limpia.

- [ ] **Step 3: `app.js`.** Al cargar: pintar de inmediato desde caché (`loadCatalog`), luego refrescar; volver a refrescar en `visibilitychange` → visible. Sin búsqueda: plano interactivo + secciones en orden con título sticky (`id="sec-{id}"`) y filas nombre/precio. Con búsqueda: plano oculto, resultados con la sección en gris bajo el nombre. Filas como `<button>` que abren la ficha. Render con un solo `innerHTML` por cambio (245 filas es barato); escapar HTML de los nombres.
Textos fijos:
  - Sin resultados: `No hay productos con «{q}».` + botón `Agregar «{q}»` (lo conecta la tarea 7).
  - Caché vieja: barra discreta `Sin conexión. Mostrando los precios guardados.`
  - Sin caché y sin red: `No se pudieron cargar los precios. Revisa la conexión.` + botón `Reintentar`.

- [ ] **Step 4: Verificar en navegador** (servidor local `npx serve .` o `python -m http.server`). Capturas a 320, 375 y 1280 px: nombres largos ("Todos los helados de agua (menos palo palito)") envuelven sin empujar el precio; tocar "Estante 2" en el plano salta a la sección; escribir "jabon" muestra 2 resultados al instante; la ficha muestra precio grande y mini plano con la zona marcada; sin red (DevTools offline) tras una carga previa, abre con la barra de caché.

- [ ] **Step 5: Commit** — `feat: interfaz de consulta de precios`

---

### Task 7: Editar, agregar y borrar productos

**Files:**
- Modify: `src/app.js`, `index.html`, `styles.css`

**Interfaces:**
- Consumes: `saveProduct`, `deleteProduct`, `cacheProducts` (tarea 4); `parsePriceInput` (tarea 3); `SECTIONS` (tarea 5).

- [ ] **Step 1: Código del local.** Al primer guardado, pedir `Código del local` en el mismo diálogo (`type="password"`, `autocomplete="off"`); guardarlo en `localStorage['codigo']`. Ante `bad-pin`: borrar el guardado, mostrar `Código incorrecto.` y volver a pedirlo sin cerrar ni perder lo escrito.

- [ ] **Step 2: Cambiar precio.** En la ficha, botón `Cambiar precio` → input `inputmode="numeric"` con el precio actual seleccionado + botón `Guardar precio`. Si `parsePriceInput` da `null`: `Escribe solo el número, por ejemplo 1850.` y no envía. Al guardar: botón deshabilitado con `Guardando…`; éxito → reemplazar el producto en memoria con la fila devuelta, `cacheProducts`, re-render, toast `Precio guardado`. `offline`/`server` → mensaje en la hoja `No se guardó: sin conexión. Intenta de nuevo.` / `No se guardó. Intenta de nuevo.`, el valor escrito se mantiene.

- [ ] **Step 3: Más cambios.** `<details>` "Más cambios" en la ficha: nombre, sección (`<select>` con `SECTIONS`), tipo de precio (Normal / Por kilo / 2 por), palabras de búsqueda (tags), botón `Guardar cambios`, y `Borrar producto` en `--rojo` con `confirm('¿Borrar «{nombre}»? No se puede deshacer.')` → toast `Producto borrado`.

- [ ] **Step 4: Agregar.** Botón `Agregar producto` al final de cada sección (sección preseleccionada) y el de "sin resultados" (nombre precargado con el texto buscado). Mismo formulario, toast `Producto agregado`.

- [ ] **Step 5: Verificar en navegador** contra Supabase real, con el código que entregue el usuario: cambiar un precio en un teléfono emulado y verlo en otra pestaña tras volver a ella; código malo → `Código incorrecto.`; DevTools offline → `No se guardó…` y el número sigue en el input; `1.990` se guarda como 1990. Dejar los datos como estaban.

- [ ] **Step 6: Commit** — `feat: edición de precios protegida por código`

---

### Task 8: Fotos de productos

**Files:**
- Create: `src/photo.js`
- Modify: `src/app.js`, `styles.css`
- Test: `tests/photo.test.mjs`

**Interfaces:**
- Consumes: `uploadPhoto` (tarea 4), `saveProduct`.
- Produces: `fitSize(w: number, h: number, max = 480) -> {w, h}` y `resizeImage(file: File) -> Promise<Blob>` (JPEG calidad 0.8, lado mayor ≤ 480 px, vía `createImageBitmap` + `<canvas>`).

- [ ] **Step 1: Test** de la parte pura: `fitSize(4000, 3000)` → `{w: 480, h: 360}`; `fitSize(300, 200)` → `{w: 300, h: 200}`; `fitSize(1000, 3000)` → `{w: 160, h: 480}`. **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.

- [ ] **Step 5: UI.** En "Más cambios": `<input type="file" accept="image/*" capture="environment">` con etiqueta `Sacar foto`; al elegir: `resizeImage` → `uploadPhoto` → `saveProduct(pin, {id, image_url})` → toast `Foto guardada`. Foto en la ficha (`loading="lazy"`, 160 px de alto, `object-fit: contain`) y miniatura 40×40 en la fila solo si existe (las filas sin foto no reservan espacio). No se buscan fotos en internet automáticamente (derechos de autor y tiempo); se sacan en el local, lo que además arma el set de fotos para el reconocimiento futuro.

- [ ] **Step 6: Verificar** subiendo una foto desde el teléfono o un archivo; la imagen subida pesa < 100 KB. **Commit** — `feat: fotos de productos desde la cámara`

---

### Task 9: App instalable, offline y publicación

**Files:**
- Create: `manifest.webmanifest`, `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `sw.js`, `.github/workflows/keepalive.yml`
- Modify: `index.html`

- [ ] **Step 1: Manifest** `name: "Precios del almacén"`, `short_name: "Precios"`, `display: "standalone"`, `background_color: #F3F4F1`, `theme_color: #2E5E4E`, `lang: es-CL`; ícono: etiqueta de precio amarilla sobre verde repisa (SVG → PNG 192/512 maskable, con cualquier herramienta local).

- [ ] **Step 2: `sw.js`** stale-while-revalidate para los archivos propios (cache `almacen-v1`; subir el número en cada despliegue), nunca intercepta peticiones a Supabase. Registrar en `app.js`.

- [ ] **Step 3: Verificar** en navegador: tras una visita, recargar con DevTools offline → la app abre con los precios guardados; Lighthouse (si está disponible) "Installable" OK.

- [ ] **Step 4: Publicar (con OK del usuario, el repo queda público).** `gh repo create precios-almacen --public --source . --push`; activar GitHub Pages desde `main` raíz (`gh api -X POST repos/{owner}/precios-almacen/pages -f "source[branch]=main" -f "source[path]=/"`). Verificar la URL publicada en el teléfono emulado.

- [ ] **Step 5: Keepalive.** Supabase gratis pausa proyectos tras 7 días sin uso (vacaciones del local). `keepalive.yml`: `schedule: cron '0 12 */3 * *'` + `workflow_dispatch`, un `curl -fsS "$URL/rest/v1/products?select=id&limit=1" -H "apikey: $KEY"` con URL y KEY como secrets del repo (`gh secret set`). Ejecutar una vez con `gh workflow run keepalive.yml` y ver que pase.

- [ ] **Step 6: Commit y push** — `feat: PWA offline y publicación`

---

## Fuera de alcance (anotado para después)

- **Reconocer producto por foto:** necesita varias fotos reales por producto. La tarea 8 ya junta una por producto en el bucket `fotos`; el siguiente paso sería un plan aparte (p. ej. embeddings de imagen comparados en el navegador, o un modelo de visión vía API).
- Historial de cambios de precio, usuarios con cuentas individuales, búsqueda con errores de tipeo ("cocacola"), escáner de código de barras.
