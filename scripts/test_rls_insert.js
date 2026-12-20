const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function testInsert() {
  const fakeId = '00000000-0000-0000-0000-000000000099';
  const { data, error } = await supabase.from('profiles').insert([{
    id: fakeId,
    username: 'test_audit_xyz_123',
    email: 'test_audit_xyz@gmail.com',
    full_name: 'Test Audit',
    display_name: 'Test Audit',
    profession: 'Practising Architect',
    role: 'user'
  }]);
  console.log('Anon insert result:', { data, error });
}

testInsert();
