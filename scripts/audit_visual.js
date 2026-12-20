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

async function auditVisual() {
  const { data: questions } = await supabase
    .from('quiz_questions')
    .select('id, order_index, question_text, media_url, options, correct_answer')
    .eq('quiz_id', '678b488e-cb9b-494a-b5ce-8a21f9646c41')
    .order('order_index', { ascending: true });

  console.log('Visual Recognition question count:', questions?.length);
  const sample = questions?.slice(0, 5);
  console.log('Sample visual recognition questions:', JSON.stringify(sample, null, 2));

  const invalidPrompts = questions?.filter(q => !q.question_text.startsWith('Which of the following buildings was designed by'));
  console.log('Invalid prompts count:', invalidPrompts?.length);
}

auditVisual();
