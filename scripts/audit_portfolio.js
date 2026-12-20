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

async function auditPortfolio() {
  const { data: questions } = await supabase
    .from('quiz_questions')
    .select('id, order_index, question_text, media_url, options, correct_answer')
    .eq('quiz_id', '9de91646-5a9a-4e5b-9f74-b78c1a1d9feb')
    .order('order_index', { ascending: true });

  console.log('Portfolio question count:', questions?.length);
  const sample = questions?.slice(0, 5);
  console.log('Sample portfolio questions:', JSON.stringify(sample, null, 2));

  const invalidPrompts = questions?.filter(q => !q.question_text.startsWith('Which of the following projects is'));
  console.log('Invalid prompts count:', invalidPrompts?.length);
}

auditPortfolio();
