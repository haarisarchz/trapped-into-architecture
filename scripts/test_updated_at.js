const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function testUpdatedAt() {
  const { data, error } = await supabase.from('profiles').insert([{
    id: '99999999-9999-9999-9999-999999999999',
    email: 'test@example.com',
    username: 'testupdatedat',
    updated_at: new Date().toISOString()
  }]);
  console.log('Insert with updated_at error:', error);
}

testUpdatedAt();
