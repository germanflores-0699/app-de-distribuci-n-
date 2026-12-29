# MU9 (MuNueve)

MU9: plataforma donde las marcas nuevas suben su producto, la app lo categoriza y les muestra los
comercios cercanos donde encaja. Los comercios se registran con el link de cada marca.

**Etapa 1** (esta versión): registro por link, categorización, directorio de comercios con mapa,
puntos de venta por afinidad en toda la República (o por estado, o cerca), productos similares
y **oferta de prueba por link**: cada marca define su prueba (ej. 12 piezas de regalo y 12 a
consignación) y a qué estados envía; los negocios se registran con su link, dejan su dirección y
piden la prueba; la marca las aprueba, marca enviadas y recibidas, y las descarga en CSV. Los cobros (suscripción mensual y comisión
por pedido) llegan en la etapa 2; el esquema ya trae `subscriptionStatus` y `UsageEvent` para medir uso por empresa.

## Cómo correrla

```bash
npm install
cp .env.example .env
npm run db:setup     # crea la base local (Postgres) y carga categorías y comercios de ejemplo
npm run dev          # http://localhost:3000
```

- Registro de marcas: `http://localhost:3000/registro/marcas`
- Cada marca recibe en su panel su propio link para que los negocios le pidan prueba.
- Panel → Oferta de prueba: qué incluye la prueba y a qué estados envías.
- Panel → Solicitudes de prueba: aprobar, marcar enviada o recibida, nota de guía y CSV.
- Panel → Tus envíos en el mapa: cada prueba aprobada con su ruta (sale de la marca, línea azul lo
  recorrido, camioneta donde va). La marca pone paquetería y guía al enviar y agrega "En camino, ciudad".
- `/rastreo/<código>`: rastreo público tipo DHL (etapas, mapa, historial, link a la paquetería). El
  negocio lo ve desde su panel y puede marcar "Ya lo recibí".
- Panel → Ventas y comisión: recompras entregadas del mes, comisión de Mu9 y suscripción. La prueba no
  paga comisión. `/admin/comisiones` muestra el total de todas las marcas a los correos de `MU9_ADMIN_EMAILS`.
- Panel → Clientes: base de clientes como la de Stripe. Se llena sola con los negocios que se registraron con
  el link, pidieron prueba, dijeron que les interesa o le dieron “me interesa” en Descubre; la marca agrega otros a mano. Pestañas Activos, Nuevos,
  Interesados, Inactivos y Con tarjeta, búsqueda, CSV y ficha con pedidos, mensajes y notas. La tarjeta se guarda
  en Stripe (Checkout en modo setup, sin cobro): la marca la captura o le manda al cliente el link `/tarjeta/<token>`.
  En la base solo queda la referencia de Stripe, marca, últimos 4 dígitos y vencimiento.
- `npm test` corre las pruebas (categorización, distancias y afinidad).

## Llaves (todas opcionales en esta etapa)

| Variable | Para qué | Sin ella |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Categorizar productos con Claude | Se categoriza por palabras clave |
| `GOOGLE_PLACES_API_KEY` | Llenar el directorio con comercios reales (Panel → Directorio) | Se usan 34 comercios de ejemplo en CDMX, Torreón, Guadalajara, Monterrey, Puebla, Querétaro y Mérida |
| `INEGI_DENUE_TOKEN` | Traer miles de comercios reales de todo México del DENUE del INEGI (Panel → Encontrar comercios). Gratis | El botón “Traer del INEGI” queda apagado |
| `MU9_SECRET` | Cifrar la contraseña del correo de cada marca para el envío automático de correos | No se puede conectar un correo |

| `MU9_COMMISSION_PCT` | % que cobra Mu9 por recompra | 8 |
| `MU9_SUBSCRIPTION_MXN` | Suscripción mensual de la marca | 300 |
| `MU9_SMTP_HOST`, `MU9_SMTP_PORT`, `MU9_SMTP_USER`, `MU9_SMTP_PASSWORD`, `MU9_MAIL_FROM` | Correo de Mu9 que manda el enlace de “¿Olvidaste tu contraseña?”. Sin ellos, el dueño crea el enlace en `/admin` → cuenta → Usuarios | Nadie lo ve |
| `MU9_ADMIN_EMAILS` | Correos del dueño: entran a `/admin` (todo Mu9) | Nadie lo ve |
| `STRIPE_SECRET_KEY` | Guardar tarjetas de los clientes (Panel → Clientes) y cobrar a las marcas (Panel → Cobros) | La base de clientes funciona; los botones de tarjeta y de pago avisan que falta Stripe |
| `STRIPE_WEBHOOK_SECRET` | Avisos de Stripe en `/api/stripe/webhook` (pagó, falló el pago, canceló) | La suscripción se activa al volver de Stripe, pero no se entera de cobros fallidos ni cancelaciones |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Avisos "thin" de las cuentas conectadas en `/api/stripe/webhook-cuentas` | El panel igual lee el estado en vivo de Stripe |
| `STRIPE_SUBSCRIPTION_PRICE_ID` | Precio mensual creado en Stripe para la suscripción | Se arma el precio con `MU9_SUBSCRIPTION_MXN` |
| `ENVIA_TOKEN` | Cotizar, comprar y rastrear guías con Envia.com | El botón no aparece; la marca pone su guía a mano |
| `ENVIA_MODE` | `live` = guías reales. Otro valor = ambiente de prueba, solo visible para `MU9_ADMIN_EMAILS` | Prueba |
| `ENVIA_WEBHOOK_SECRET` | Avisos de rastreo en `/api/envia/webhook` | El rastreo se actualiza al abrirlo, cada 30 minutos |
| `MU9_SHIPPING_FEE_MXN` | Pesos que se suman a cada envío que paga el comercio, para cubrir la tarifa de Stripe | 0 |

### Guías de paquetería (Envia.com)

El envío de la prueba lo paga el comercio. Panel → Solicitudes → **Enviar por paquetería**: la marca pone peso y medidas;
el comercio abre `/envio/<código>` (desde su panel o el link que le manda la marca), compara DHL, Estafeta, FedEx y
Paquetexpress y paga con tarjeta (Stripe Checkout en la cuenta de Mu9). Con el pago confirmado, Mu9 compra la guía con su
saldo de Envia.com y la marca imprime el PDF. Si no se puede comprar o la marca la cancela, al comercio se le regresa su dinero.

- Para guías reales hacen falta `ENVIA_TOKEN`, `ENVIA_MODE=live`, `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`.
- `activeTrialId` y `stripePaymentIntentId` únicos evitan comprar o cobrar dos veces. Si Envia no confirma una compra,
  queda **Por revisar** en `/admin/guias`, donde también se ven las devoluciones pendientes.
- Código: `src/lib/envia.ts` (API), `src/lib/shipping.ts` (reglas), `src/lib/shipping-labels.ts` (pago, compra y rastreo).

### Stripe Connect: tienda y cuentas de las marcas

Cada marca es una cuenta conectada de Stripe (Accounts v2, México, Dashboard Express, configuración
merchant; Stripe cobra sus tarifas a la marca y responde por pérdidas, como se eligió en el Dashboard). Panel → Ventas y comisión → **Activar cobros con Stripe**
crea la cuenta y abre el onboarding de Stripe (`/panel/cobros/stripe`); el estado se lee siempre en
vivo de Stripe. **Vender en la tienda** crea el producto en Stripe a nivel plataforma (la cuenta de la
marca queda en `metadata.stripeAccountId`). `/tienda` muestra productos y marcas; cada compra es un
cargo directo en la cuenta de la marca con `application_fee_amount` = comisión de la marca (8%). Código en
`src/lib/connect.ts` y `src/lib/store.ts`.

### Cobro a las marcas (Stripe Billing)

Panel → Cobros → **Activar con tarjeta** abre la página de Stripe (Checkout, modo suscripción) por
`MU9_SUBSCRIPTION_MXN` al mes, cobrada a la cuenta conectada de la marca (`customer_account`). Cada recompra entregada se agrega como renglón a la próxima factura de
la suscripción, así la marca recibe un solo cargo al mes: suscripción + comisiones. Con **Cambiar
tarjeta, ver facturas o cancelar** entra al portal de Stripe (activarlo una vez en Stripe →
Settings → Billing → Customer portal). Webhook: `https://mu9.mx/api/stripe/webhook` con los eventos
`checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.paid` e `invoice.payment_failed`.

Las llaves van en `.env`, que nunca se sube al repositorio.

## Panel del dueño (`/admin`)

Solo para los correos de `MU9_ADMIN_EMAILS`; a cualquier otra persona le responde 404.

- Resumen, marcas, comercios (con datos fiscales, constancia y fotos), solicitudes y envíos, contactos, cobros y bitácora.
- Búsqueda y filtros en cada lista; **Exportar a Excel** con los mismos filtros, o toda la base en un solo archivo.
- **Bitácora (`AuditLog`)**: `src/lib/db.ts` anota sola cada alta, cambio y baja (antes y después, quién, IP).
  También entradas, ver datos fiscales y exportar. La base no deja editar ni borrar la bitácora (trigger).
- **Integridad**: índices en todas las llaves foráneas y reglas `CHECK` (estatus válidos, piezas y montos no negativos,
  correos en minúsculas). Van `NOT VALID`: aplican a lo nuevo sin bloquear datos viejos.
- **Respaldo diario**: `.github/workflows/respaldo-diario.yml` hace `pg_dump` cifrado cada noche y lo guarda 90 días.
  Necesita los secretos `NEON_DATABASE_URL` y `RESPALDO_CLAVE` en GitHub. Neon gratis solo regresa 6 horas atrás.

## Estructura

- `prisma/schema.prisma`: modelo de datos multi-empresa (marcas y comercios son `Organization`).
- `prisma/seed-data.ts`: categorías, tipos de comercio que encajan con cada una y comercios de ejemplo.
- `src/lib/categorize*.ts`: categorización por reglas y con Claude.
- `src/lib/match.ts`: score de afinidad 0 a 100. Cerca de ti: tipo de comercio 50, cercanía 30, reputación 20. Por estado o en toda la República la distancia no cuenta.
- `src/lib/geo.ts`: los 32 estados y ciudades principales, para ubicar marcas y negocios.
- `src/lib/trials.ts`: estados de una solicitud de prueba, cobertura de envío y CSV.
- `src/lib/places.ts`: proveedor de Google Places (patrón intercambiable).
- `src/app/`: páginas (registro, panel, producto con mapa, directorio, mercado).

## Producción (Vercel + Neon)

- Base de datos: Postgres en Neon, conectada desde Vercel (Storage → Neon). La integración llena
  `DATABASE_URL` (con pooler) y `DATABASE_URL_UNPOOLED` (directa, la usa Prisma para migrar).
- En cada despliegue Vercel corre `npm run vercel-build`: aplica migraciones, carga categorías y
  comercios de ejemplo (es idempotente) y construye la app.
- Dominio principal `mu9.mx`; `munueve.com` redirige a `mu9.mx` (se configura en Vercel → Domains).
- En local necesitas un Postgres (por ejemplo `docker run -p 5432:5432 -e POSTGRES_USER=mu9 -e POSTGRES_PASSWORD=mu9 postgres:16`).
