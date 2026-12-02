// GB Team · conexión con Supabase
// Copia estos dos valores de Supabase → Project Settings → API (o "Connect").
// La clave publishable / anon está pensada para ir en la web: lo que protege
// los datos son las reglas de seguridad (RLS) de supabase/1_esquema.sql y
// tener desactivados los registros públicos.
window.GB_CONFIG = {
  supabaseUrl: 'https://jbwyjvtqttuxxahxqqgn.supabase.co',
  supabaseKey: 'sb_publishable_o8j0313mX2KpFqRm6NMeng_6kHQ_arI',
  // Clave pública VAPID de los avisos con la app cerrada (la privada solo está en Supabase)
  vapidPublicKey: 'BByJlIOgVPNy7PZBYdZXi1jldoW-5_LOfTkzKR5fe-wn9lmxcXqQo3MXuDvRaOWbZnLEEsq80tJUpQDmDziztNg'
};
