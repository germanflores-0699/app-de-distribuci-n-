# Mini Mercado

Plataforma donde las marcas nuevas suben su producto, la app lo categoriza y les muestra los
comercios cercanos donde encaja. Los comercios se registran con el link de cada marca.

**Etapa 1** (esta versión): registro por link, categorización, directorio de comercios con mapa,
puntos de venta por afinidad y productos similares. Los cobros (suscripción mensual y comisión
por pedido) llegan en la etapa 2; el esquema ya trae `subscriptionStatus` y `UsageEvent` para medir uso por empresa.

## Cómo correrla

```bash
npm install
cp .env.example .env
npm run db:setup     # crea la base local (SQLite) y carga categorías y comercios de ejemplo
npm run dev          # http://localhost:3000
```

- Registro de marcas: `http://localhost:3000/registro/marcas`
- Cada marca recibe en su panel su propio link para registrar comercios.
- `npm test` corre las pruebas (categorización, distancias y afinidad).

## Llaves (todas opcionales en esta etapa)

| Variable | Para qué | Sin ella |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Categorizar productos con Claude | Se categoriza por palabras clave |
| `GOOGLE_PLACES_API_KEY` | Llenar el directorio con comercios reales (Panel → Directorio) | Se usan 22 comercios de ejemplo en CDMX y Torreón |

Las llaves van en `.env`, que nunca se sube al repositorio.

## Estructura

- `prisma/schema.prisma`: modelo de datos multi-empresa (marcas y comercios son `Organization`).
- `prisma/seed-data.ts`: categorías, tipos de comercio que encajan con cada una y comercios de ejemplo.
- `src/lib/categorize*.ts`: categorización por reglas y con Claude.
- `src/lib/match.ts`: score de afinidad 0 a 100 (tipo de comercio 50, cercanía 30, reputación 20).
- `src/lib/places.ts`: proveedor de Google Places (patrón intercambiable).
- `src/app/`: páginas (registro, panel, producto con mapa, directorio, mercado).

## Producción

Cambiar el `provider` de `prisma/schema.prisma` a `postgresql` y apuntar `DATABASE_URL` a Supabase.
