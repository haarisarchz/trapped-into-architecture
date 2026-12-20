const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function testSignUpWithOptions() {
  const rand = Math.floor(Math.random() * 899999 + 100000);
  const { data, error } = await supabase.auth.signUp({
    email: `testarch${rand}@gmail.com`,
    password: 'Password123!@#',
    options: {
      data: {
        username: `user_${rand}`,
        full_name: 'Architect Test',
        display_name: 'Architect Test',
        profession: 'Practising Architect'
      }
    }
  });
  console.log('SignUp with options.data:', { userId: data?.user?.id, error });
}

testSignUpWithOptions();
