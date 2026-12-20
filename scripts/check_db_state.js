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

async function check() {
  const { data: q1 } = await supabase.from('quiz_questions').select('id, question_text, media_url, options, correct_answer').eq('quiz_id', 'b2430f0a-943c-4cc4-b128-bcdadb19d6b0').ilike('media_url', '%pompidou%');
  console.log('Pompidou in Styles:', JSON.stringify(q1, null, 2));

  const { data: q2 } = await supabase.from('quiz_questions').select('id, question_text, media_url, options, correct_answer').eq('quiz_id', 'b2430f0a-943c-4cc4-b128-bcdadb19d6b0').ilike('media_url', '%iim-ahmedabad%');
  console.log('IIM Ahmedabad in Styles:', JSON.stringify(q2, null, 2));

  const { data: q3 } = await supabase.from('quiz_questions').select('id, question_text, media_url, options, correct_answer').eq('quiz_id', '678b488e-cb9b-494a-b5ce-8a21f9646c41').limit(2);
  console.log('Visual Recognition sample:', JSON.stringify(q3, null, 2));

  const { data: q4 } = await supabase.from('quiz_questions').select('id, question_text, media_url, options, correct_answer').eq('quiz_id', '28945df0-9e30-4992-867f-2353df849358').limit(2);
  console.log('Geography sample:', JSON.stringify(q4, null, 2));

  const { data: q5 } = await supabase.from('quiz_questions').select('id, question_text, media_url, options, correct_answer').eq('quiz_id', '9de91646-5a9a-4e5b-9f74-b78c1a1d9feb').limit(2);
  console.log('Portfolio sample:', JSON.stringify(q5, null, 2));
}
check();
