# Configurar la base de datos (una sola vez)

1. Crea una cuenta gratis en <https://supabase.com> y un proyecto nuevo (región São Paulo, la más cercana a Chile). Guarda la contraseña de la base en un lugar seguro.
2. En el proyecto, abre **SQL Editor**, pega todo `schema.sql` y presiona **Run**.
3. En una consulta nueva pega todo `seed.sql` y presiona **Run** (carga los 245 productos del PDF).
4. En otra consulta nueva, crea el código del local (mínimo 6 caracteres, cámbialo por el tuyo):

   ```sql
   insert into app_secret (pin_hash) values (crypt('TU-CODIGO', gen_salt('bf')))
   on conflict (id) do update set pin_hash = excluded.pin_hash;
   ```

   Ese mismo comando sirve para cambiar el código más adelante. No queda guardado en ningún archivo.
5. En **Project Settings > API** copia la **Project URL** y la clave **anon public**, y pégalas en `src/config.js`.

Para volver a cargar los precios desde el PDF (borra los actuales): `node scripts/parse-prices.mjs data/precios.txt > supabase/seed.sql` y repetir el paso 3.
