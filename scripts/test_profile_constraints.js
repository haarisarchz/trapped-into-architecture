const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function testProfilesInsert() {
  // Test 1: exact insert that handle_new_user_profile does
  const fakeId = '11111111-1111-1111-1111-111111111111';
  const { data, error } = await supabase.from('profiles').insert([{
    id: fakeId,
    email: 'test@example.com',
    username: 'karthik.test.unique.domain.99281',
    full_name: 'test',
    display_name: 'test',
    role: 'user'
  }]);
  console.log('Insert test result:', error);
  if (!error) {
    await supabase.from('profiles').delete().eq('id', fakeId);
  }
}

testProfilesInsert();
