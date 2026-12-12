# Titan OS: publicar una aplicación

Resumen propio de https://docs.titanos.tv/publishing (leída el 2026-12-12; verificar antes de usarlo, puede cambiar).

**Guía principal (elegida por el dueño):** https://docs.titanos.tv/devviewinstall — cómo probar una aplicación propia en el televisor con DevView. Los pasos están más abajo, en "DevView y Sandbox".

## Para publicar en la tienda (apps HTML5 o HbbTV)
1. Comprobar compatibilidad con las especificaciones técnicas y de contenido (https://docs.titanos.tv/media-specifications.md, sin leer).
2. Cuenta en https://partners.titanos.tv/.
3. "Add new app": dirección de prueba, datos para probar (usuarios, DRM) e ícono y descripción (https://docs.titanos.tv/app-assets-specifications.md, sin leer).
4. Si hay muro de pago o bloqueo por país: habilitar las IP de "QA Information" y dar credenciales.
5. Control de entrada (sobre todo reproducción y teclas), control completo, correcciones y control final sobre la dirección de producción.
6. Para salir publicada hace falta **acordar términos y condiciones con el área comercial** (bd@titanos.tv).

Cambios grandes (reproducción, DRM, navegación) se reenvían; los chicos se suben directo.

## Lo que esa página NO dice
Si puede publicar un particular, plazos, costos, derechos de contenidos, uso personal, ni nada de DevView, Sandbox o unir el televisor. El índice de la documentación está en https://docs.titanos.tv/llms.txt (sin leer).

## Nuestro caso
SandyTV es de **uso familiar y no se publica en tiendas** (AGENTS.md). El camino es Sandbox + DevView para probar en el televisor propio; el acceso está pedido (reclamo CPS-116, ver ESTADO.md).

## DevView y Sandbox (documentación leída el 2026-12-12; no probado)

**Acceso** (https://docs.titanos.tv/devviewinstall.md, /asking-for-support.md): requiere aprobación; se pide desde el portal y se reclama por "Report an issue → Accounts and access". Sin acceso al portal: apponboarding@titanos.tv. No informa plazos ni condiciones.

**Cuando aprueben** (/devviewinstall.md):
1. En el portal, DevView → Sandbox → botón de arriba a la derecha para agregar la app (dirección: https://sandy7222.github.io/sandytv/p/).
2. En el televisor abrir DevView (en Philips 2020-2022 está en "Smart TV collection / App Gallery"; en los demás, en "Apps").
3. En el portal, Device Management → "Add new device" y escribir el código del televisor.

**No dice** si la app de Sandbox queda instalada, aparece en el menú de inicio o vence.

**Teclas que reciben las apps** (/remote-control.md): CH+ `PageUp` 33, CH− `PageDown` 34, rojo 403, verde 404, amarillo 405, azul 406, Atrás `Backspace` (Philips 8, JVC 461). Las teclas de marca (Netflix, Ajustes, Fuente) no llegan.

**A revisar cuando haya acceso:** la página de canales ya atiende 33/34, colores y Atrás. La de películas (`web/p/pelis/`) solo atiende `Escape` y el Atrás del navegador: dentro de DevView el Atrás puede no andar.
