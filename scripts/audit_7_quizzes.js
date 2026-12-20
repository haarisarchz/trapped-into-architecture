const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://bcifyymjfktabtsmocnc.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y'
);

async function inspectQuizzes() {
  const { data: quizzes, error } = await supabase.from('quizzes').select('id, title, slug, category, description').order('id');
  if (error) { console.error('Error fetching quizzes:', error); return; }
  
  console.log('Total Quizzes in DB:', quizzes.length);
  for (const q of quizzes) {
    const { count } = await supabase.from('quiz_questions').select('id', { count: 'exact', head: true }).eq('quiz_id', q.id);
    const { data: sampleQ } = await supabase.from('quiz_questions').select('*').eq('quiz_id', q.id).limit(1);
    console.log('\n======================================================');
    console.log(`QUIZ #${q.id}: ${q.title}`);
    console.log(`Slug: ${q.slug}`);
    console.log(`Category: ${q.category}`);
    console.log(`Total Question Count: ${count}`);
    if (sampleQ && sampleQ.length > 0) {
      const s = sampleQ[0];
      console.log(`Question Type: ${s.question_type}`);
      console.log(`Sample Question Prompt: ${s.question_text}`);
      console.log(`Options Type: ${Array.isArray(s.options) ? (s.options[0]?.startsWith('http') || s.options[0]?.startsWith('/') ? 'Photos (URLs)' : 'Text Names') : 'None'}`);
      console.log(`Sample Options:`, s.options);
      console.log(`Correct Answer: ${s.correct_answer}`);
      console.log(`Clue 1 (Location): ${s.clue_location || 'None'}`);
      console.log(`Clue 2 (Architect): ${s.clue_architect || 'None'}`);
      console.log(`Clue 3 (Year): ${s.clue_year || 'None'}`);
      console.log(`Clue 4 (Style): ${s.clue_style || 'None'}`);
      console.log(`Explanation / Fun Fact: ${s.explanation_clue || 'None'}`);
    }
  }
}

inspectQuizzes();
