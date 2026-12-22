# Configurar la base de datos (una sola vez)

1. Crea una cuenta gratis en <https://supabase.com> y un proyecto nuevo (región São Paulo, la más cercana a Chile). Guarda la contraseña de la base en un lugar seguro.
2. En el proyecto, abre **SQL Editor**, pega todo `schema.sql` y presiona **Run**.
3. En una consulta nueva pega todo `seed.sql` y presiona **Run** (carga los 245 productos del PDF).
4. En otra consulta nueva, crea el código del local (cambia `TU-CODIGO` por el tuyo). Tras **8 intentos con código incorrecto en 30 minutos**, la edición se bloquea 30 minutos para todos (los precios se siguen viendo): eso impide adivinar un código corto probando. Igual, mientras más largo, más seguro:

   ```sql
   insert into app_secret (pin_hash) values (crypt('TU-CODIGO', gen_salt('bf')))
   on conflict (id) do update set pin_hash = excluded.pin_hash;
   ```

   Ese mismo comando sirve para cambiar el código más adelante. No queda guardado en ningún archivo.
5. En **Project Settings > API Keys** copia la **Project URL** y la clave pública: la **publishable** (`sb_publishable_…`) o, en proyectos antiguos, la **anon public** (`eyJ…`). Sirven las dos. **Nunca** copies la `secret` ni la `service_role`. Pégalas en `src/config.js`.

## Uso diario

- En cada teléfono, abre la página y usa **Agregar a pantalla de inicio**. En iPhone es importante: si no está instalada, Safari borra los precios guardados después de 7 días sin abrirla.
- La app instalada en iPhone guarda sus datos aparte de Safari: el código del local se pide de nuevo una vez.

## Cosas a saber

- **Fotos:** cualquiera que tenga la dirección de la base puede subir archivos de hasta 300 KB al espacio de fotos (no puede cambiar precios sin el código). Si algún día el espacio usado en Supabase sube sin explicación, avísame.
- **Respaldo:** cada 3 días GitHub guarda una copia de todos los precios (Actions > keepalive > Artifacts, se guardan 90 días). Si GitHub avisa que desactivó el workflow por falta de actividad, actívalo de nuevo con un clic.

Para volver a cargar los precios desde el PDF (borra los actuales): `node scripts/parse-prices.mjs data/precios.txt > supabase/seed.sql` y repetir el paso 3.
