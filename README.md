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

## Publicación
Cada cambio en `main` se publica solo en GitHub Pages con `.github/workflows/publicar.yml`:
https://jescobarma.github.io/SITEMA-INTEGRAL-DE-GESTI-N/

Configuración única: Settings → Pages → Source: **GitHub Actions**.
Para clientes de pago se puede mover a Cloudflare Pages sin cambiar código
(build `npm run build`, salida `out`, sin `NEXT_PUBLIC_BASE_PATH`).

## Pantallas
- `/login` inicio de sesión
- `/` panel con indicadores de inventario
- `/productos` catálogo (crear: gerente y administrativo)
- `/inventario` existencias por lote y fecha de vencimiento
- `/alertas` vencidos, por vencer y bajo stock mínimo
