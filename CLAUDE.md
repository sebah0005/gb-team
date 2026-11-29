# GB Team

## Reglas permanentes

- **Actualización automática de GB Team:** al terminar cada bloque de trabajo (una fase, una funcionalidad, una corrección importante o cuando el usuario cierre la sesión), ejecuta el skill `actualizar-gbteam` sin que el usuario lo pida. Lee primero el estado para usar los id reales, marca como hechas solo las tareas que de verdad se terminaron, crea las pendientes que surgieron, añade las ideas que el usuario mencionó (con `"proyecto": "swhite"` si son mejoras de swhite) y deja un resumen corto. No muestres ni escribas la clave. Si GB Team no responde, avísalo en una línea y sigue sin bloquear el trabajo.
