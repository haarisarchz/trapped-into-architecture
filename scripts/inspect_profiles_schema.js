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

async function inspectProfiles() {
  // 1. Get sample profile to see all column names
  const { data: sample, error: sErr } = await supabase.from('profiles').select('*').limit(2);
  console.log('Sample profile columns:', sample ? Object.keys(sample[0] || {}) : 'No rows', sErr);

  // 2. Check if there are constraints or if we can query pg_catalog / rpc
  // Let's test what happens when creating a dummy user in auth.users or if a trigger exists
  const { data: testProfiles, error: pErr } = await supabase
    .from('profiles')
    .select('id, username, email, profession, role')
    .order('created_at', { ascending: false })
    .limit(5);
  console.log('Recent 5 profiles in DB:', testProfiles, pErr);
}

inspectProfiles();
