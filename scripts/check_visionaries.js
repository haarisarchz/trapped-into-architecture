const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkVisionaries() {
  const { data: quiz } = await supabase.from('quizzes').select('*').ilike('slug', '%visionar%').single();
  console.log('Quiz slug:', quiz?.slug, 'id:', quiz?.id);
  
  if (quiz) {
    const { data: questions } = await supabase.from('quiz_questions').select('*').eq('quiz_id', quiz.id).order('order_index', { ascending: true });
    console.log('Total questions:', questions?.length);
    
    const missingOnDisk = [];
    const valid = [];
    questions.forEach((q, i) => {
      const url = q.media_url;
      let diskPath = '';
      if (url && url.startsWith('/')) {
        diskPath = 'public' + url;
      }
      const exists = diskPath && fs.existsSync(diskPath);
      if (!exists) {
        missingOnDisk.push({ index: i + 1, answer: q.correct_answer, media_url: url, diskPath });
      } else {
        const stats = fs.statSync(diskPath);
        valid.push({ index: i + 1, answer: q.correct_answer, media_url: url, size: stats.size });
      }
    });

    console.log(`\nValid images: ${valid.length}`);
    console.log(`Missing images on disk: ${missingOnDisk.length} out of ${questions.length}`);
    missingOnDisk.forEach(m => console.log(`Q${m.index} [${m.answer}]: ${m.media_url} (path: ${m.diskPath})`));

    // Also check if any question has difficulty tag
    console.log('\nDifficulty distribution:');
    const diffs = {};
    questions.forEach(q => {
      const diffTag = q.accepted_aliases?.find(a => a.startsWith('diff:')) || 'none';
      diffs[diffTag] = (diffs[diffTag] || 0) + 1;
    });
    console.log(diffs);
  }
}
checkVisionaries();
