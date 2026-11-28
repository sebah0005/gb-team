# GB Team

Hub de comunicación de la asociación: inicio, chat en tiempo real, ideas con votos, tareas, calendario, proyectos con fases, notas y archivos.

Web: https://sebah0005.github.io/gb-team/

## Cómo funciona

- **Página:** `index.html`, publicada con GitHub Pages desde la rama `main`.
- **Datos:** Supabase (base de datos, inicio de sesión, tiempo real y archivos). La conexión está en `config.js`.
  La clave de `config.js` es la *publishable*, pensada para ir en la web. Lo que protege los datos son las reglas de seguridad (RLS).
- **Acceso:** cada socio crea su cuenta desde la app con "Crear mi cuenta". Solo funcionan los correos que estén en la lista de socios (`public.allowed_members`).

## Archivos de Supabase

| Archivo | Para qué |
|---|---|
| `supabase/1_esquema.sql` | Tablas, seguridad, tiempo real y almacenamiento. Se ejecuta una vez. |
| `supabase/2_socios.sql` | Lista de correos permitidos y alta automática del perfil al registrarse. |
| `supabase/3_datos_iniciales.sql` | Opcional: proyectos, tareas e ideas de ejemplo del prototipo. |

Los correos reales de los socios no se guardan en este repositorio: se escriben solo en el SQL Editor de Supabase.

## Añadir un socio

En Supabase → SQL Editor:

```sql
insert into public.allowed_members (email, handle, name, ini, hex)
values ('correo@ejemplo.com', 'jes', 'Jesús', 'Je', '#cfcfd5');
```

Después, esa persona entra en la web y pulsa "Crear mi cuenta".

## Límites del plan gratis

- Archivos: 1 GB en total y 50 MB por archivo.
- El asistente Claude todavía responde con textos de ejemplo.
