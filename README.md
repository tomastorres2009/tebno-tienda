# TeBno reforzada para Netlify

Esta versión mantiene la apariencia anterior y refuerza la capa interna para publicar en Netlify con más tolerancia a fallos y sincronización más rápida.

## Qué trae esta versión

- **Netlify Functions** para la API principal.
- **Netlify Blobs con consistencia fuerte** como capa principal de datos cuando está desplegada en Netlify.
- **Réplicas persistentes internas** en varios stores de Blobs para que una copia dañada o incompleta no deje la tienda sin datos.
- **Historial de snapshots** para recuperación adicional.
- **Detección rápida de cambios** con consulta ligera de versión antes de recargar toda la base.
- **Respaldo del navegador** con caché local y cola de reintentos.
- **Servidor local de prueba** con `server.js` para desarrollo fuera de Netlify.
- **Recuperación ante cliente desfasado**: si una sesión vieja guarda cambios, el backend intenta conservar también lo nuevo que ya existía.

## Cómo desplegar en Netlify

1. Sube esta carpeta a un repositorio Git.
2. Conecta ese repositorio en Netlify.
3. Deja que Netlify detecte `netlify.toml`.
4. Asegúrate de que el deploy instale dependencias desde `package.json`.
5. Publica el sitio.

La ruta pública usada por la tienda es:
- `/.netlify/functions/store`
- y también `/api/store` por redirección.

## Desarrollo local

```bash
npm install
npm start
```

Luego abre:

```text
http://localhost:8888
```

## Scripts

- `npm start` → servidor local
- `npm run dev` → servidor local
- `npm run dev:netlify` → prueba con Netlify Dev
- `npm run deploy` → despliegue a Netlify

## Estado de sincronización

En Netlify, los clientes:
- consultan una **versión remota ligera** con frecuencia,
- recargan la base completa solo cuando detectan cambio,
- y conservan una copia local si el servidor no responde temporalmente.

Eso da un tiempo real práctico: normalmente los cambios se reflejan en pocos segundos y, tras un guardado, la revisión se acelera durante unos ciclos para que otros visitantes lo vean antes.

## Claves iniciales

- Admin: `tebno123`
- Asesor: `asesor123`

## Nota importante

Dentro de Netlify no existe una garantía absoluta de “imposible de caerse”, pero esta versión sí queda bastante más robusta: usa persistencia fuerte, réplicas, snapshots, caché local y reintentos automáticos sin mover el diseño original.
