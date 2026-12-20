const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function inspect() {
  const { data: quizzes, error: qErr } = await supabase.from('quizzes').select('id, slug, title').order('created_at', { ascending: true });
  if (qErr) console.error('Quizzes err:', qErr);
  console.log('Quizzes found:', quizzes?.length);
  quizzes?.forEach(q => console.log(`- ${q.id}: ${q.slug} (${q.title})`));

  const { data: scores, error: sErr } = await supabase.from('quiz_scores').select('*').order('created_at', { ascending: false });
  if (sErr) console.error('Scores err:', sErr);
  console.log('\nTotal scores in DB:', scores?.length);
  console.log(JSON.stringify(scores, null, 2));
}

inspect();
