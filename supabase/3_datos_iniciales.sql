-- =====================================================================
-- GB Team · datos iniciales (OPCIONAL)
-- Carga los proyectos, tareas, ideas, notas y fechas del prototipo para
-- no empezar en blanco. El chat empieza vacío.
-- Las fechas se calculan desde el día en que lo ejecutes.
-- Ejecútalo una sola vez, después de 1_esquema.sql.
-- =====================================================================

insert into public.projects (id, name, descr, status, owners, channels, phases, folders, ended_on) values
('roblox', 'Juego de Roblox', 'Juego de aventuras para Roblox: exploración, cofres escondidos y una tienda de objetos.', 'active',
 '{seb,jes}', '{chat,arte,codigo}',
 '[{"name":"Idea y diseño","desc":"Concepto, referencias, paleta y nombre"},{"name":"Modelado","desc":"Personajes, escenarios y objetos"},{"name":"Animaciones","desc":"Caminar, saltar, atacar"},{"name":"Programación y pruebas","desc":"Scripts, niveles, pruebas con amigos"},{"name":"Lanzamiento","desc":"Publicar, anunciar, medir resultados"}]',
 '[{"id":"img","name":"Banco de imágenes","c":"sage","img":true},{"id":"m3d","name":"Modelos 3D","c":"sky"},{"id":"audio","name":"Audio","c":"lilac"},{"id":"docs","name":"Documentos","c":"amber"}]', null),
('webs', 'Webs para restaurantes', 'Sitios sencillos con menú QR para restaurantes del barrio.', 'active',
 '{max,seb}', '{chat,clientes}',
 '[{"name":"Investigación","desc":"Restaurantes interesados"},{"name":"Propuesta","desc":"Precios y presentación"},{"name":"Diseño","desc":"Plantilla, fotos y versión móvil"},{"name":"Entrega","desc":"Publicar y capacitar"}]',
 '[{"id":"fotos","name":"Fotos de platos","c":"sage","img":true},{"id":"menus","name":"Menús","c":"amber"},{"id":"clientes","name":"Clientes","c":"sky"}]', null),
('publi', 'Publicidad', 'Campaña para dar a conocer a la asociación y sus servicios.', 'active',
 '{jos,max}', '{chat}',
 '[{"name":"Investigación","desc":"Encuesta y competencia"},{"name":"Campaña","desc":"Guion, piezas y publicación"},{"name":"Medición","desc":"Resultados y ajustes"}]',
 '[{"id":"refs","name":"Referencias","c":"sage","img":true},{"id":"encuestas","name":"Encuestas","c":"amber"}]', null),
('tienda', 'Tienda online', 'Vender plantillas y recursos digitales hechos por la asociación.', 'pending', '{}', '{chat}', '[]', '[]', null),
('youtube', 'Canal de YouTube', 'Mostrar cómo trabajamos los proyectos, desde la idea hasta el lanzamiento.', 'pending', '{}', '{chat}', '[]', '[]', null),
('logo', 'Logo de la asociación', 'Identidad visual: logo, colores y tipografía de la asociación.', 'archived', '{max,jos}', '{chat}', '[]', '[]', '2026-10-15');

insert into public.tasks (title, project, phase, who, col, due_date, today) values
('Paleta de colores','roblox',0,'max','done',null,false),
('Nombre del juego','roblox',0,'jos','done',null,false),
('Tablero de referencias','roblox',0,'jes','done',null,false),
('Modelar personaje base','roblox',1,'seb','doing',current_date,false),
('Mapa nivel 1','roblox',1,'jes','doing',current_date+3,false),
('Cofres y monedas','roblox',1,'jes','done',null,false),
('Árboles y rocas','roblox',1,'max','done',null,false),
('Texturas del terreno','roblox',1,'jos','done',null,false),
('Animación de salto','roblox',2,'jes','todo',current_date,false),
('Animación de caminar','roblox',2,'jes','todo',null,false),
('Menú principal (UI)','roblox',3,'max','todo',null,false),
('Sonidos de pasos','roblox',3,'jos','todo',null,false),
('Repositorio creado','roblox',3,'seb','done',null,false),
('Logo del juego','roblox',4,'max','review',null,true),
('Lista de restaurantes del barrio','webs',0,'max','done',null,false),
('Entrevista a La Fonda','webs',0,'seb','done',null,false),
('Propuesta de precios','webs',1,'seb','done',null,false),
('Presentación para clientes','webs',1,'max','done',null,false),
('Plantilla de menú','webs',2,'max','done',null,false),
('Diseño de la portada','webs',2,'jes','done',null,false),
('Fotos de platos','webs',2,'jes','doing',current_date+1,false),
('Enviar cotización restaurante','webs',2,'seb','todo',current_date-1,false),
('Versión móvil','webs',2,'max','review',null,false),
('Publicar sitio de La Fonda','webs',3,'max','todo',current_date+6,false),
('Subir boceto del logo','publi',0,'seb','done',null,true),
('Encuesta a clientes','publi',0,'jos','todo',current_date+3,false),
('Análisis de la competencia','publi',0,'jos','doing',null,true),
('Referencias de anuncios','publi',0,'max','todo',null,false),
('Guion del anuncio','publi',1,'jes','todo',null,false);

insert into public.ideas (title, descr, author, votes, tags, comments, created_at) values
('Tienda de ropa digital en Roblox','Vender skins y accesorios dentro del juego.','jes','{jes,seb,max}','{Roblox,Ingresos}',0, now()-interval '2 days'),
('Plantilla de menú con código QR','Producto repetible para restaurantes pequeños: se vende varias veces con pocos cambios.','max','{max,jos}','{Webs}',0, now()-interval '3 days'),
('Merch pixel del juego','Stickers y llaveros con los personajes para vender en ferias.','jos','{jos}','{Roblox,Ventas}',0, now()-interval '3 hours');

insert into public.notes (project, title, body, author, hist) values
('roblox','Acta reunión 21 nov','<p><b>Asistentes:</b> los 4.</p><ul><li>Jesús termina el mapa del nivel 1 esta semana.</li><li>Sebastian revisa el personaje base antes del viernes.</li><li>Las animaciones empiezan cuando cierre el modelado.</li></ul><p><b>Acuerdo:</b> probamos el juego con amigos el 15 de diciembre.</p>','max','["Sebastian creó la nota el 21 nov"]'),
('roblox','Requisitos del nivel 1','<ul><li>Bosque con 3 caminos.</li><li>5 cofres escondidos.</li><li>Una cueva con un jefe pequeño.</li></ul>','jes','[]'),
('roblox','Guion del tutorial','<p>El jugador despierta en el pueblo. Un gato le enseña a saltar y a abrir cofres.</p>','jos','[]'),
('webs','Ficha: La Fonda','<p><b>Estado:</b> cotizado.</p><p><b>Quiere:</b> menú con QR, horario y botón para reservar.</p>','max','[]'),
('publi','Ideas de campaña','<ul><li>Video corto de cómo trabajamos.</li><li>Antes y después de una web.</li></ul>','jos','[]');

insert into public.decisions (project, day, title, who_text) values
('roblox','2026-11-14','Reparto 40/30/30 de las ganancias del juego','Los 4'),
('roblox','2026-11-09','Usar Roblox Studio y Luau; código en GitHub','Sebastian y Jesús'),
('roblox','2026-11-02','Estilo de GB Team: negro, cristal translúcido y plata','Los 4'),
('webs','2026-11-18','Precio base por web: paquete con menú QR incluido','Los 4'),
('publi','2026-11-20','La campaña arranca en enero','Máximo y José');

-- Reuniones semanales (los sábados de las próximas 6 semanas) y lanzamientos
insert into public.events (day, hora, title, kind, created_by)
select d::date, '16:00', 'Reunión semanal', 'meet', null
from generate_series(current_date + ((6 - extract(dow from current_date)::int + 7) % 7), current_date + 42, interval '7 days') d;

insert into public.events (day, hora, title, kind, created_by) values
('2026-12-15','','Prueba del juego con amigos','launch',null);
