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

async function auditGeography() {
  const { data: questions } = await supabase
    .from('quiz_questions')
    .select('id, order_index, question_text, media_url, options, correct_answer')
    .eq('quiz_id', '28945df0-9e30-4992-867f-2353df849358')
    .order('order_index', { ascending: true });

  console.log('Geography question count:', questions?.length);
  const sample = questions?.slice(0, 5);
  console.log('Sample geography questions:', JSON.stringify(sample, null, 2));

  // Check how many have 3 parts (City, State/Region, Country)
  const nonThreePart = questions?.filter(q => {
    return !q.correct_answer || q.correct_answer.split(',').length < 3;
  });
  console.log('Questions with fewer than 3 parts in correct_answer:', nonThreePart?.map(q => ({ id: q.id, ans: q.correct_answer })));
}

auditGeography();
