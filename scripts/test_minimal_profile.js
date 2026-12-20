const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
env.split('\n').forEach(line => {
  const parts = line.trim().split('=');
  const k = parts[0];
  const v = parts.slice(1).join('=');
  if (k && v) envVars[k.trim()] = v.trim().replace(/^["']|["']$/g, '');
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function inspectNullability() {
  const testId = '22222222-2222-2222-2222-222222222222';
  const { error } = await supabase.from('profiles').insert([{
    id: testId,
    email: 'test_min@example.com',
    username: 'test_min_user'
  }]);
  console.log('Insert with only id, email, username error:', error);
  if (!error) {
    const { data } = await supabase.from('profiles').select('*').eq('id', testId).single();
    console.log('Inserted minimal profile defaults:', Object.entries(data).filter(([k, v]) => v !== null));
    await supabase.from('profiles').delete().eq('id', testId);
  }
}

inspectNullability();
