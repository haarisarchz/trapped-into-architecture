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

async function auditStyles() {
  const { data: questions } = await supabase
    .from('quiz_questions')
    .select('id, order_index, question_text, media_url, options, correct_answer')
    .eq('quiz_id', 'b2430f0a-943c-4cc4-b128-bcdadb19d6b0')
    .order('order_index', { ascending: true });

  console.log('Styles question count:', questions?.length);

  const slashes = questions?.filter(q => {
    const inAns = q.correct_answer && q.correct_answer.includes('/');
    const inOpts = Array.isArray(q.options) && q.options.some(o => o.includes('/'));
    return inAns || inOpts;
  });

  console.log('Questions with slashes in options or answer:', slashes?.length);
  if (slashes?.length) {
    console.log(slashes.map(q => ({ id: q.id, ans: q.correct_answer, opts: q.options })));
  }

  // Check Lotus Temple (order_index 10 or media lotus-temple)
  const lotus = questions?.find(q => q.media_url?.includes('lotus'));
  console.log('Lotus Temple:', lotus);

  // Check Casa Batllo (order_index 25 or media casa-batllo)
  const batllo = questions?.find(q => q.media_url?.includes('casa-batllo'));
  console.log('Casa Batllo:', batllo);
}

auditStyles();
