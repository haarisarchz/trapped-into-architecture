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
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY || envVars.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function checkCatalog() {
  const { data, error } = await supabase.from('architecture_catalog').select('*');
  console.log('Total catalog rows:', data?.length);
  if (data && data.length) {
    const pompidou = data.find(c => JSON.stringify(c).toLowerCase().includes('pompidou'));
    console.log('Pompidou:', JSON.stringify(pompidou?.data, null, 2));
    const iim = data.find(c => JSON.stringify(c).toLowerCase().includes('ahmedabad'));
    console.log('IIM:', JSON.stringify(iim?.data, null, 2));
  }
}
checkCatalog();
