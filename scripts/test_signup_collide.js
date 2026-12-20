const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function testSignUpFailure() {
  // Let's test with an email whose prefix ALREADY EXISTS in profiles.username!
  // e.g. 'karthik@gmail.com' (karthik is an existing username in profiles!)
  const { data, error } = await supabase.auth.signUp({
    email: 'karthik.test.unique.domain.99281@gmail.com',
    password: 'Password123!',
  });
  console.log('SignUp without options.data:', { user: data?.user?.id, error });

  // Now let's test with an email whose prefix is 'karthik@something.com' where 'karthik' already exists as a username!
  const { data: d2, error: e2 } = await supabase.auth.signUp({
    email: 'karthik@unique-random-domain-77123.com',
    password: 'Password123!',
  });
  console.log('SignUp with colliding email prefix:', { user: d2?.user?.id, error: e2 });
}

testSignUpFailure();
