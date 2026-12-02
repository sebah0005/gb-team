# GB Team

## Reglas permanentes

- **Actualización automática de GB Team:** al terminar cada bloque de trabajo (una fase, una funcionalidad, una corrección importante o cuando el usuario cierre la sesión), ejecuta el skill `actualizar-gbteam` sin que el usuario lo pida. Lee primero el estado para usar los id reales, marca como hechas solo las tareas que de verdad se terminaron, crea las pendientes que surgieron, añade las ideas que el usuario mencionó (con `"proyecto": "swhite"` si son mejoras de swhite) y deja un resumen corto. No muestres ni escribas la clave. Si GB Team no responde, avísalo en una línea y sigue sin bloquear el trabajo.

## Código

- La web está repartida en `index.html` (estructura), `css/app.css` y `js/01-…` a `js/10-…` (ámbito global compartido, se cargan en orden). El README explica qué hay en cada archivo.
- Antes de cada commit que toque la web, ejecuta `node scripts/check.mjs`. GitHub Actions lo repite y no publica si falla.
- Jesús también trabaja en este repositorio: haz `git pull` antes de empezar y trabaja en una rama con PR cuando el cambio sea grande.
