# Sistema Integral de Gestión · App web

Interfaz web (computador, tableta y celular) del sistema de gestión para distribuidoras.

Esta app **solo muestra y captura datos**. La base de datos, las reglas de negocio y la
seguridad (políticas RLS por empresa y rol) viven en Supabase y se versionan en un
repositorio privado aparte.

## Desarrollo local
```bash
cp .env.example .env.local
npm install
npm run dev
```

## Publicar en Cloudflare Pages (gratis)
1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → este repositorio.
2. Framework preset: **Next.js (Static HTML Export)**.
3. Build command: `npm run build` · Build output directory: `out`.
4. Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ver `.env.example`).
5. En Supabase → Authentication → URL Configuration, agrega la URL que entrega Cloudflare.

## Pantallas
- `/login` inicio de sesión
- `/` panel con indicadores de inventario
- `/productos` catálogo (crear: gerente y administrativo)
- `/inventario` existencias por lote y fecha de vencimiento
- `/alertas` vencidos, por vencer y bajo stock mínimo
