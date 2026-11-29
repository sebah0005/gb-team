# GB Team

Hub de comunicación de la asociación: chat en tiempo real con hilos, ideas con votos y comentarios, tareas, calendario, proyectos con fases, notas, archivos y un asistente con Claude.

Web: https://sebah0005.github.io/gb-team/ (se puede instalar como app en el móvil y en el ordenador).

## Cómo funciona

- **Página:** `index.html`, publicada con GitHub Pages desde la rama `main`. `manifest.webmanifest`, `sw.js` e `icons/` la hacen instalable.
- **Datos:** Supabase (base de datos, inicio de sesión, tiempo real y archivos). La conexión está en `config.js`.
  La clave de `config.js` es la *publishable*, pensada para ir en la web. Lo que protege los datos son las reglas de seguridad (RLS).
- **Acceso:** cada socio crea su cuenta desde la app con "Crear mi cuenta". Solo funcionan los correos de la lista de socios (`public.allowed_members`).
- **Asistente:** la función `supabase/functions/asistente` llama a Claude con la clave de Anthropic guardada como secreto en Supabase (nunca en la web). Máximo 30 preguntas por socio y día.

## Archivos de Supabase

| Archivo | Para qué |
|---|---|
| `supabase/1_esquema.sql` | Tablas, seguridad, tiempo real y almacenamiento. |
| `supabase/2_socios.sql` | Lista de correos permitidos y alta automática del perfil al registrarse. |
| `supabase/3_datos_iniciales.sql` | Opcional: proyectos, tareas e ideas del prototipo. |
| `supabase/4_mejoras.sql` | v0.5: hilos, editar/borrar mensajes, comentarios en ideas, fijados, socios pendientes y límite del asistente. |
| `supabase/5_claude_api.sql` | v0.6: claves personales, sesiones de trabajo y la conexión para que el Claude de cada socio lea y actualice GB Team. |
| `supabase/8_ideas_proyectos.sql` | v0.7: ideas para proyectos que ya existen (segundo apartado del tablero de ideas). |
| `supabase/functions/asistente/index.ts` | Función del asistente Claude. |
| `claude/actualizar-gbteam/SKILL.md` | Habilidad para Claude Code / app de Claude: "actualiza GB Team". |

## Actualizar GB Team desde tu Claude

1. En GB Team → **Ajustes → Conecta tu Claude**, crea tu clave y ejecuta en una terminal el comando que te muestra (la guarda en `~/.gbteam/token`).
2. Instala la habilidad: copia la carpeta `claude/actualizar-gbteam` en `~/.claude/skills/` (Windows: `%USERPROFILE%\.claude\skills\`).
3. Al terminar una sesión de trabajo, dile a Claude: **"actualiza GB Team"**. Lee el estado del equipo, marca las tareas hechas, crea las nuevas, añade ideas, decisiones o fechas y deja el resumen en el proyecto → **Sesiones**. Los porcentajes se recalculan solos.

Si usas Claude en la web o en el móvil (sin acceso a tu ordenador): en GB Team → proyecto → Sesiones, pulsa **"Instrucciones para Claude"**, pégalas en tu chat y luego pega el JSON que te devuelva en **"Pegar informe"**.

Los correos reales de los socios no se guardan en este repositorio: se escriben solo en el SQL Editor de Supabase.

## Añadir un socio

Jesús y el socio 4 ya están en la lista con un correo provisional. Cuando tengas su correo, en Supabase → SQL Editor:

```sql
update public.allowed_members set email = 'correo-real@gmail.com' where handle = 'jes';
-- y para el 4.º, cambia también su nombre:
update public.allowed_members set email = 'otro@gmail.com', name = 'Nombre', ini = 'No' where handle = 's4';
```

Para alguien nuevo:

```sql
insert into public.allowed_members (email, handle, name, ini, hex)
values ('correo@gmail.com', 'ana', 'Ana', 'An', '#b8b8c0');
```

Después, esa persona entra en la web y pulsa "Crear mi cuenta". Cuando estéis todos, conviene cerrar el registro (Authentication → "Allow new users to sign up" desactivado).

## Límites del plan gratis

- Archivos: 1 GB en total y 50 MB por archivo.
- Los avisos llegan mientras la app está abierta (aunque sea en segundo plano); no hay avisos con la app completamente cerrada.
