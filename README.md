# RYSN Performance Dashboard (Vercel)

El mismo dashboard del artifact de Claude, pero publicado en Vercel para que el cliente lo vea con un link y datos en vivo.

## Cómo se actualizan los datos

Una tarea programada de Claude corre todos los días a la 1:05 AM Pacific. Lee Meta, Shopify, Klaviyo y Windsor con los conectores de Claude de Camila y guarda una fila por día en `data/` (ver `scripts/DAILY_TASK.md`). Al subir eso a `main`, Vercel publica los datos nuevos solo. El sitio arma cualquier período (Day, Week, Month, Year, Custom, comparaciones y breakdowns) sumando esos días. Vercel no necesita tokens de las plataformas.

- Los datos llegan hasta el último día completo (hora Pacific).
- Para volver a datos en vivo con tokens: poner `DATA_SOURCE=live` y los tokens de `.env.example` en Vercel.

## Cómo funciona

- `public/page/`: las pantallas del dashboard, copiadas sin cambios.
- `public/runtime.js`: reemplaza al motor del artifact (datos, cálculos, gráficos, guardado).
- `api/ds.js`: trae los datos de Shopify, Meta, Klaviyo y Windsor (ChatGPT Ads) con tus tokens. Guarda una copia en Supabase unos minutos para no pegarle de más a las plataformas.
- `api/store.js`: lo que se carga a mano (clasificaciones, costos, conceptos, cambios, alertas, resúmenes) vive en Supabase.
- `api/feedback.js` y `public/page/feedback.js`: el formulario de Feedback. Cualquiera que abre el dashboard puede mandar respuestas; leerlas o borrarlas pide `EDIT_KEY`. Las preguntas están al principio de `feedback.js`.
- `lib/where.js`: los textos de la sección "Where we're at". Se editan ahí. Salen por `api/where.js`, que pide `VIEW_KEY`; no pasarlos a `public/`, que se puede leer sin contraseña.
- Los tokens van **solo** en las variables de entorno de Vercel. Nunca en el código.

## Puesta en marcha (una sola vez)

1. **Supabase**: SQL Editor → pegar `supabase/schema.sql` → Run. Si hay datos para importar, pegar también `supabase/seed.sql` → Run. Copiar *Project URL* y la *service_role key* (Settings → API).
2. **Tokens**
   - Meta: Business Settings → Usuarios del sistema → generar token con `ads_read`, `read_insights`, `instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`.
   - Shopify: Dev Dashboard → crear app → scopes `read_orders`, `read_products`, `read_checkouts`, `read_customers` → en "Protected customer data" pedir acceso a nombre y email (para ver quién compró) → instalar en la tienda → copiar Client ID y Client secret.
   - Klaviyo: Settings → API keys → Private key de solo lectura (Read-only).
   - Windsor.ai: Settings → API key.
3. **Vercel**: Add New → Project → importar este repo → en *Environment Variables* cargar los nombres de `.env.example` con sus valores → Deploy.
4. Abrir el link. Para guardar cambios, la página pide la clave `EDIT_KEY` una vez.

## Variables

Ver `.env.example`. `VIEW_KEY` es opcional: si la ponés, el link pide esa contraseña para entrar (recomendado, porque la tabla de ventas muestra nombres de clientes).

## Probar en tu compu

`node dev-server.js` y abrir http://localhost:3000 (con un archivo `.env` cargado en tu terminal).
