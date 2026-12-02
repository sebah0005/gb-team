# GB Team

Hub de comunicación de la asociación: chat en tiempo real con hilos, ideas con votos y comentarios, tareas, calendario, proyectos con fases, notas, archivos y un asistente con Claude.

Web: https://sebah0005.github.io/gb-team/ (se puede instalar como app en el móvil y en el ordenador).

## Cómo funciona

- **Código de la web:** `index.html` (solo la estructura), `css/app.css` (estilos) y `js/` (el código, por secciones):

  | Archivo | Qué tiene |
  |---|---|
  | `js/01-iconos.js` | Iconos. |
  | `js/02-arte.js` | Arte generativo (semitono, ASCII, tinta). |
  | `js/03-datos.js` | Estado, datos cargados, cálculos y piezas pequeñas. |
  | `js/04-vistas.js` | Vistas: inicio, chat, ideas, tareas, calendario, proyecto, panel… |
  | `js/05-marco.js` | Menú lateral, barra superior y `render()`. |
  | `js/06-supabase.js` | Sesión, carga de datos y tiempo real. |
  | `js/07-ventanas-avisos.js` | Ventanas, hilos, comentarios, avisos (también los push) y app instalable. |
  | `js/08-sesiones-claude.js` | Sesiones de trabajo y claves para Claude. |
  | `js/09-pizarron.js` | Pizarrón compartido. |
  | `js/10-acciones.js` | Botones (`ACTS`), formularios, eventos y arranque (`boot()`). |

  Se cargan en ese orden y comparten el mismo ámbito global (no son módulos). Si añades un archivo, ponlo también en `index.html` y en `SHELL` de `sw.js`.
- **Publicación:** GitHub Pages por la acción `.github/workflows/publicar.yml`: en cada push a `main` revisa el código (`node scripts/check.mjs`) y solo publica si está bien. `manifest.webmanifest`, `sw.js` e `icons/` la hacen instalable.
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
| `supabase/6_crear_proyectos.sql` | Claude puede crear proyectos desde el informe. |
| `supabase/7_arreglo_proyectos.sql` | Arreglo: proyecto y tareas en un solo informe. |
| `supabase/8_pizarron.sql` | v0.7: pizarrón compartido (trazos guardados, solo socios). |
| `supabase/9_tareas_sin_asignar.sql` | v0.8: tareas sin responsable, con el botón "Me la quedo". |
| `supabase/10_panel_proyectos.sql` | v0.8: pestaña Panel de cada proyecto (enlaces a sus paneles de administración). |
| `supabase/11_copias_seguridad.sql` | v0.8: copia de seguridad semanal (necesita la función `copia-seguridad`). |
| `supabase/12_avisos_push.sql` | v0.8: avisos con la app cerrada (necesita la función `avisos-push`). |
| `supabase/functions/asistente/index.ts` | Función del asistente Claude. |
| `supabase/functions/copia-seguridad/index.ts` | Guarda cada domingo todas las tablas en el almacén privado `copias`. |
| `supabase/functions/avisos-push/index.ts` | Envía los avisos con la app cerrada (Web Push). |
| `supabase/functions/gbteam-mcp/index.ts` | Conector MCP para que Claude en claude.ai lea y actualice los datos de GB Team. |
| `claude/actualizar-gbteam/SKILL.md` | Habilidad para Claude Code / app de Claude: "actualiza GB Team". |

## Actualizar GB Team desde tu Claude

1. En GB Team → **Ajustes → Conecta tu Claude**, crea tu clave y ejecuta en una terminal el comando que te muestra (la guarda en `~/.gbteam/token`).
2. Instala la habilidad: copia la carpeta `claude/actualizar-gbteam` en `~/.claude/skills/` (Windows: `%USERPROFILE%\.claude\skills\`).
3. Al terminar una sesión de trabajo, dile a Claude: **"actualiza GB Team"**. Lee el estado del equipo, marca las tareas hechas, crea las nuevas, añade ideas, decisiones o fechas y deja el resumen en el proyecto → **Sesiones**. Los porcentajes se recalculan solos.

Si usas Claude en la web o en el móvil (sin acceso a tu ordenador): en GB Team → proyecto → Sesiones, pulsa **"Instrucciones para Claude"**, pégalas en tu chat y luego pega el JSON que te devuelva en **"Pegar informe"**.

Los correos reales de los socios no se guardan en este repositorio: se escriben solo en el SQL Editor de Supabase.

## Conector MCP para claude.ai

La función `gbteam-mcp` deja que Claude en claude.ai (web, escritorio y móvil) lea y actualice los **datos** de GB Team sin pasar por Claude Code. No cambia la web.

- **Herramientas:** `gbteam_estado` (lee el estado, igual que `gb_api_state`) y `gbteam_actualizar` (recibe el mismo informe JSON del skill `actualizar-gbteam` y lo envía a `gb_api_update`). No hay ninguna herramienta para borrar.
- **Quién firma:** todo lo que suba el conector queda a nombre del socio dueño de la clave guardada en `GBTEAM_TOKEN`.
- **Seguridad:** la función se despliega con `--no-verify-jwt` y solo responde en `https://jbwyjvtqttuxxahxqqgn.supabase.co/functions/v1/gbteam-mcp/<GBTEAM_MCP_SECRET>`. Cualquier otra ruta devuelve 404. La clave de GB Team y el segmento secreto viven solo como secretos de la función (nunca en git). **La URL completa es una contraseña:** quien la tenga puede leer y añadir datos como ese socio. No la pegues en chats ni la compartas. Supabase guarda la ruta de cada petición en los registros de la función, que solo ven los administradores del proyecto.
- **Añadirlo en claude.ai:** Ajustes → Conectores → Añadir conector personalizado → pega la URL completa (sin OAuth).

Los comandos de abajo se ejecutan en PowerShell desde la carpeta del proyecto, con la CLI de Supabase con la sesión iniciada (`npx supabase login`).

### Desplegar o actualizar el código

```powershell
npx supabase functions deploy gbteam-mcp --remote=jbwyjvtqttuxxahxqqgn --no-verify-jwt --use-api
```

### Rotar el secreto de la URL

Genera un segmento nuevo, guárdalo como secreto sin imprimirlo y muéstralo una sola vez:

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$sec = ([Convert]::ToBase64String($b)).TrimEnd('=').Replace('+','-').Replace('/','_')
$f = Join-Path $env:TEMP 'gbteam-mcp.env'
[IO.File]::WriteAllText($f, "GBTEAM_MCP_SECRET=$sec`n", (New-Object Text.UTF8Encoding $false))
npx supabase secrets set --remote=jbwyjvtqttuxxahxqqgn --env-file $f; Remove-Item $f
"Nueva URL: https://jbwyjvtqttuxxahxqqgn.supabase.co/functions/v1/gbteam-mcp/$sec"
```

La URL anterior deja de funcionar al momento (404). En claude.ai, borra el conector viejo y añade uno con la URL nueva.

### Cambiar la clave de GB Team que usa

Si anulas tu clave en Ajustes o quieres que firme otro socio, crea la clave nueva en GB Team → Ajustes → Conecta tu Claude (queda en `%USERPROFILE%\.gbteam\token`) y súbela sin imprimirla:

```powershell
$f = Join-Path $env:TEMP 'gbteam-mcp.env'
[IO.File]::WriteAllText($f, "GBTEAM_TOKEN=$((Get-Content "$HOME\.gbteam\token" -Raw).Trim())`n", (New-Object Text.UTF8Encoding $false))
npx supabase secrets set --remote=jbwyjvtqttuxxahxqqgn --env-file $f; Remove-Item $f
```

### Apagar el conector

- **Al momento y reversible:** borra el secreto. La función devuelve 404 a todo hasta que pongas uno nuevo.
  ```powershell
  npx supabase secrets unset GBTEAM_MCP_SECRET --remote=jbwyjvtqttuxxahxqqgn
  ```
- **Cortar también el acceso a los datos:** anula la clave en GB Team → Ajustes → Conecta tu Claude. Eso también desconecta el skill de Claude Code que use esa misma clave.
- **Quitarlo del todo:** `npx supabase functions delete gbteam-mcp --remote=jbwyjvtqttuxxahxqqgn` y `npx supabase secrets unset GBTEAM_TOKEN GBTEAM_MCP_SECRET --remote=jbwyjvtqttuxxahxqqgn`. Para volver a tenerlo, despliégalo de nuevo y pon los dos secretos.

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

## Antes de publicar

Cada push a `main` se revisa solo. Para revisarlo tú antes de subir:

```powershell
node scripts/check.mjs
```

Comprueba la sintaxis de todo el JavaScript y que existan los archivos que cargan `index.html` y `sw.js`. Si falla, GitHub no publica y la web se queda como estaba (el error sale en la pestaña **Actions** del repositorio).

## Copias de seguridad

Cada domingo a las 08:00 (UTC) la función `copia-seguridad` guarda todas las tablas en `copias/gbteam-AAAA-MM-DD.json` (almacén privado de Supabase) y deja solo las 8 últimas. No incluye los archivos subidos ni las contraseñas de inicio de sesión.

- **Ver o descargar una copia:** Supabase → Storage → `copias`.
- **Recuperar algo:** abre el JSON, busca la tabla (por ejemplo `tareas` → `"tasks"`) y vuelve a insertar las filas que falten desde el SQL Editor. Pide ayuda a Claude con el archivo y lo que se borró.
- **Cambiar el secreto:** genera uno nuevo y guárdalo en los dos sitios a la vez: secreto `BACKUP_SECRET` de la función (`npx supabase secrets set --remote=jbwyjvtqttuxxahxqqgn --env-file …`) y `gbteam_backup_secret` del Vault (`select vault.update_secret(id, 'NUEVO') from vault.decrypted_secrets where name = 'gbteam_backup_secret';`).
- **Apagarla:** `select cron.unschedule('gbteam-copia-semanal');`

## Avisos con la app cerrada

En **Ajustes → Notificaciones**, cada socio pulsa "Recibir avisos con la app cerrada" en cada dispositivo. En iPhone hay que instalar antes GB Team en la pantalla de inicio. Avisan de menciones, mensajes, tareas asignadas, tareas libres e ideas, según lo que marque cada uno.

- Los disparadores de `12_avisos_push.sql` llaman a la función `avisos-push`, que usa las claves VAPID guardadas como secretos (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) y un secreto compartido (`PUSH_SECRET` en la función y `gbteam_push_secret` en el Vault).
- La clave pública VAPID también está en `config.js`. Si se cambian las claves VAPID, hay que cambiarla allí y cada socio tiene que volver a activar los avisos.
- **Apagarlos para todos:** `drop trigger push_messages on public.messages; drop trigger push_ideas on public.ideas; drop trigger push_tasks_ins on public.tasks; drop trigger push_tasks_upd on public.tasks;` (vuelve a ejecutar `12_avisos_push.sql` para encenderlos).

## Cómo trabajar en el código

`main` es lo que está publicado, así que los cambios entran por **pull request** (regla del repositorio). La revisión automática tiene que pasar; no hace falta que nadie apruebe, así que cada quien puede fusionar su propio PR. Solo el dueño del repositorio (Sebastian) puede subir directo a `main`.

```powershell
git pull
git switch -c mi-cambio
# … cambios …
node scripts/check.mjs
git add -A
git commit -m "Qué cambia"
git push -u origin mi-cambio
gh pr create --fill
```

Cuando el PR muestre la revisión en verde, pulsa **Merge** en GitHub: se publica solo en 1–2 minutos. Si la revisión sale en rojo, el detalle está en el PR → **Details**.

Si cambias la base de datos, guarda el SQL como un archivo nuevo numerado en `supabase/` (`13_…sql`) y apúntalo en la tabla de arriba.
