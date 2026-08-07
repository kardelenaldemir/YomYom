// Supabase Edge Function (Deno). CLI ile deploy edilir, uygulamadan
// otomatik yüklenmez: `supabase functions deploy delete-account`.
//
// service_role anahtarı yalnızca burada, sunucu tarafında kullanılır —
// istemci uygulamasına asla gömülmez. Çağıran kullanıcının kimliği,
// istekle gelen JWT'den (anon client ile) doğrulanır; başka bir
// kullanıcının hesabını silmesi mümkün değildir.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  // Web istemcisi gerçek POST isteğinden önce CORS preflight gönderir.
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Yalnızca POST isteği desteklenir.' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Yetkilendirme başlığı eksik.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Sunucu yapılandırması eksik.' }, 500);
  }

  // Çağıranın kimliğini kendi JWT'siyle doğrula (yetki yükseltme yok).
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userError,
  } = await callerClient.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'Geçersiz oturum.' }, 401);
  }

  // Yalnızca burada, doğrulanmış kullanıcının kendi id'siyle service_role
  // kullanılır.
  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);

  if (deleteError) {
    return jsonResponse({ error: deleteError.message }, 500);
  }

  return jsonResponse({ success: true });
});
