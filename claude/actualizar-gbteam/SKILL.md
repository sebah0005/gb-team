---
name: actualizar-gbteam
description: Sube a GB Team (la web de la asociación) el informe de la sesión de trabajo actual. Marca tareas como hechas o en progreso, crea tareas nuevas, añade ideas, decisiones, fechas y un resumen, y así se recalculan los porcentajes de avance. Úsala cuando el usuario diga "actualiza GB Team", "sube esto a GB Team", "registra la sesión en GB Team" o algo parecido. También sirve para consultar el estado del equipo ("¿cómo vamos en GB Team?", "¿qué tareas me quedan?").
---

# Actualizar GB Team

GB Team es la web de la asociación (https://sebah0005.github.io/gb-team/). Guarda proyectos con fases, tareas, ideas, decisiones, eventos y un registro de **sesiones de trabajo**. El avance (%) de cada fase y proyecto se calcula solo con las tareas en "Hecho".

Cada socio tiene una **clave personal** de GB Team guardada en su ordenador:
- Windows: `%USERPROFILE%\.gbteam\token`
- Mac/Linux: `~/.gbteam/token`

Si el archivo no existe, para y dile al usuario: "Crea tu clave en GB Team → Ajustes → Conecta tu Claude, ejecuta el comando que te muestra y vuelve a pedírmelo". **Nunca muestres, copies ni escribas la clave en la conversación, en archivos del proyecto ni en commits.**

Datos públicos de la conexión (no son secretos):
- URL: `https://jbwyjvtqttuxxahxqqgn.supabase.co/rest/v1/rpc/`
- Cabecera `apikey`: `sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI`

## Paso 1: leer el estado actual

Lee siempre el estado antes de preparar el informe, para usar los `id` reales de las tareas y no duplicar nada.

**Windows (PowerShell):**
```powershell
$t = (Get-Content "$HOME\.gbteam\token" -Raw).Trim()
$h = @{ apikey = 'sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI' }
$body = '{"p_token":' + (ConvertTo-Json $t) + '}'
Invoke-RestMethod -Method Post -Uri 'https://jbwyjvtqttuxxahxqqgn.supabase.co/rest/v1/rpc/gb_api_state' -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | ConvertTo-Json -Depth 10
```

**Mac/Linux (bash):**
```bash
printf '{"p_token":"%s"}' "$(cat ~/.gbteam/token)" | curl -s -X POST 'https://jbwyjvtqttuxxahxqqgn.supabase.co/rest/v1/rpc/gb_api_state' \
  -H 'apikey: sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI' -H 'Content-Type: application/json' --data-binary @-
```

Devuelve: `yo` (quién eres), `socios` (claves y nombres), `proyectos` (id, fases, fase actual, progreso %), `tareas` (id, título, proyecto, fase, responsable, estado, fecha), `ideas`, `eventos_proximos` y `ultimas_sesiones`.

## Paso 2: preparar el informe

Repasa lo que se hizo en esta conversación (y, si aplica, en el repositorio: commits, archivos cambiados) y relaciónalo con las tareas existentes. Escribe el informe en un archivo temporal **fuera del proyecto** (por ejemplo en la carpeta temporal del sistema), con este formato:

```json
{
  "proyecto": "roblox",
  "resumen": "Qué se hizo, en 2 a 6 frases claras.",
  "proyectos_nuevos": [ { "nombre": "…", "descripcion": "…", "fases": ["Diseño", "Desarrollo", "Lanzamiento"], "responsables": ["seb"] } ],
  "horas": 2.5,
  "tareas_actualizar": [ { "id": 12, "estado": "hecho" } ],
  "tareas_nuevas": [ { "titulo": "…", "responsable": "seb", "fecha": "2026-12-05", "fase": 2 } ],
  "ideas_nuevas": [ { "titulo": "…", "descripcion": "…", "etiquetas": ["Roblox"], "proyecto": "swhite" } ],
  "decisiones": [ { "titulo": "…", "quien": "Sebastian y Máximo" } ],
  "eventos_nuevos": [ { "fecha": "2026-12-06", "hora": "16:00", "titulo": "…", "tipo": "reunion" } ],
  "nota": { "titulo": "…", "contenido": "Detalles técnicos o pasos que conviene guardar" }
}
```

Reglas:
- Solo `resumen` es obligatorio. Omite las listas vacías.
- En `ideas_nuevas`, pon `proyecto` (id o nombre) solo si la idea es una mejora para un proyecto que ya existe. Sin `proyecto`, es una idea para un proyecto nuevo.
- `proyecto` es el `id` o el nombre del proyecto principal de la sesión.
- `proyectos_nuevos`: solo si empieza un proyecto que todavía no existe en `proyectos`. Se crea activo con esas fases (en orden). Después puedes poner su **nombre** en `proyecto` y en las tareas del mismo informe. Si ya existe uno con ese nombre, no se duplica.
- **Tareas que ya existen → `tareas_actualizar` con su `id`.** No crees una tarea nueva si ya hay una parecida.
- `estado`: `por hacer`, `en progreso`, `en revisión` o `hecho`. Marca "hecho" solo lo que de verdad quedó terminado.
- `tareas_nuevas`: lo que quedó pendiente o surgió en la sesión. `responsable` es la clave del socio (`seb`, `max`, `jes`, `jos`…); si no se dice, se asigna a quien envía. `fase` es el número (1, 2…) o parte del nombre; si se omite, va a la fase actual.
- Puedes cambiar también `titulo`, `responsable`, `fecha` o `fase` de una tarea existente en `tareas_actualizar`.
- Fechas en formato `AAAA-MM-DD`.
- **No inventes trabajo** ni marques tareas de otros socios como hechas si no se trabajaron en esta sesión.
- El informe no puede borrar nada; si hay que borrar algo, dile al usuario que lo haga desde la web.
- Si la sesión tocó varios proyectos, pon el principal en `proyecto` y usa `"proyecto": "…"` dentro de cada tarea nueva o decisión que sea de otro.

Antes de enviar, enseña al usuario un resumen corto de los cambios (qué tareas se marcan, cuáles se crean). Si el usuario ya pidió expresamente "actualiza GB Team", envíalo sin esperar más confirmación, salvo que algo sea dudoso (por ejemplo, no sabes si una tarea quedó terminada): en ese caso pregunta solo eso.

## Paso 3: enviar el informe

**Windows (PowerShell)** (con el informe en `$f`):
```powershell
$t = (Get-Content "$HOME\.gbteam\token" -Raw).Trim()
$u = Get-Content $f -Raw -Encoding UTF8
$h = @{ apikey = 'sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI' }
$body = '{"p_token":' + (ConvertTo-Json $t) + ',"p_update":' + $u + '}'
Invoke-RestMethod -Method Post -Uri 'https://jbwyjvtqttuxxahxqqgn.supabase.co/rest/v1/rpc/gb_api_update' -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | ConvertTo-Json -Depth 10
```

**Mac/Linux (bash)** (con el informe en `$f`):
```bash
printf '{"p_token":"%s","p_update":%s}' "$(cat ~/.gbteam/token)" "$(cat "$f")" | curl -s -X POST 'https://jbwyjvtqttuxxahxqqgn.supabase.co/rest/v1/rpc/gb_api_update' \
  -H 'apikey: sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI' -H 'Content-Type: application/json' --data-binary @-
```

La respuesta trae `cambios` (lo aplicado), `errores` (lo que no se pudo, con el motivo) y `progreso` (el % nuevo de cada proyecto tocado). Borra el archivo temporal del informe.

## Paso 4: contar el resultado

Dile al usuario, en pocas líneas: qué tareas se marcaron, cuáles se crearon, el nuevo % de cada proyecto y cualquier error con su motivo. El resumen queda en GB Team → proyecto → **Sesiones**, y el resto del equipo lo ve al momento.

Errores frecuentes:
- `Clave de GB Team no válida o anulada`: la clave se anuló o está mal copiada; hay que crear otra en Ajustes.
- `No existe el proyecto`: revisa el `id` en `proyectos` del paso 1.
- `ya existe una tarea con ese título`: usa `tareas_actualizar` con el `id` de esa tarea.
- `Could not find the function`: falta ejecutar `supabase/5_claude_api.sql` en Supabase.
