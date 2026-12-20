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
const supabaseAdmin = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

async function testAuthTrigger() {
  // Test by checking existing usernames
  const { data: profiles, error } = await supabaseAdmin.from('profiles').select('username, email').limit(20);
  console.log('Usernames count:', profiles?.length);

  // Let's check if the trigger handle_new_user_profile is active
  // We can see if auth.users has users without profiles or profiles with matching IDs
  const { data: users, error: uErr } = await supabaseAdmin.auth.admin.listUsers();
  console.log('Total auth users:', users?.users?.length, uErr);

  // Check if any auth user failed to get a profile
  const userIds = users?.users?.map(u => u.id) || [];
  const { data: pMatches } = await supabaseAdmin.from('profiles').select('id, username').in('id', userIds.slice(0, 10));
  console.log('Matched profiles for first 10 users:', pMatches?.length);
}

testAuthTrigger();
