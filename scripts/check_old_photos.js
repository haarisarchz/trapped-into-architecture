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

async function checkAllQuestions() {
  const { data: questions } = await supabase.from('quiz_questions').select('id, quiz_id, question_text, media_url, options, correct_answer');
  console.log('Total questions in DB:', questions.length);

  const pompidouOld = questions.filter(q => q.media_url === '/quizzes/centre-pompidou.jpg' || (Array.isArray(q.options) && q.options.includes('/quizzes/centre-pompidou.jpg')));
  console.log('Pompidou old count:', pompidouOld.length, pompidouOld.map(q => ({ id: q.id, quiz_id: q.quiz_id, media: q.media_url })));

  const iimOld = questions.filter(q => q.media_url === '/quizzes/iim-ahmedabad-louis-kahn.jpg' || (Array.isArray(q.options) && q.options.includes('/quizzes/iim-ahmedabad-louis-kahn.jpg')));
  console.log('IIM old count:', iimOld.length, iimOld.map(q => ({ id: q.id, quiz_id: q.quiz_id, media: q.media_url })));

  const bakerOld = questions.filter(q => q.media_url === '/quizzes/centre-for-development-studies-baker.jpg' || (Array.isArray(q.options) && q.options.includes('/quizzes/centre-for-development-studies-baker.jpg')));
  console.log('Baker old count:', bakerOld.length);

  const doshiOld = questions.filter(q => q.media_url === '/quizzes/iim-bangalore-doshi.jpg' || (Array.isArray(q.options) && q.options.includes('/quizzes/iim-bangalore-doshi.jpg')));
  console.log('Doshi old count:', doshiOld.length);
}
checkAllQuestions();
