const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkClues() {
  const { data: questions } = await supabase.from('quiz_questions').select('*').eq('quiz_id', 'f16fdc77-927e-4532-b426-ea674f156695');
  
  questions.forEach((q, i) => {
    const parts = (q.explanation_clue || '').split('||').map(s => s.trim());
    const bPhoto = parts[2];
    let exists = false;
    if (bPhoto) {
      exists = fs.existsSync('public' + bPhoto);
    }
    console.log(`Q${i+1} [${q.correct_answer}]: bPhoto = ${bPhoto} (exists on disk: ${exists})`);
  });
}
checkClues();
