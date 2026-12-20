const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkAllQuizzes() {
  const { data: quizzes } = await supabase.from('quizzes').select('*');
  const { data: questions } = await supabase.from('quiz_questions').select('*');

  console.log(`Auditing ${questions.length} questions across ${quizzes.length} quizzes...`);

  const missingFiles = [];
  const emptyMedia = [];

  for (const q of questions) {
    const quiz = quizzes.find(qz => qz.id === q.quiz_id);
    const quizSlug = quiz ? quiz.slug : 'unknown';

    // In photo matching quiz (678b488e-cb9b-494a-b5ce-8a21f9646c41), media_type is 'none' and options are images
    if (quizSlug === 'visual-recognition-match-architect-building-photo') {
      // Check options
      q.options?.forEach(opt => {
        if (opt.startsWith('/') && !fs.existsSync('public' + opt)) {
          missingFiles.push({ quiz: quizSlug, qId: q.id, type: 'option', path: opt });
        }
      });
      continue;
    }

    if (!q.media_url || q.media_url.trim() === '') {
      emptyMedia.push({ quiz: quizSlug, qId: q.id, answer: q.correct_answer });
    } else if (q.media_url.startsWith('/')) {
      if (!fs.existsSync('public' + q.media_url)) {
        missingFiles.push({ quiz: quizSlug, qId: q.id, type: 'media_url', path: q.media_url });
      }
    }
  }

  console.log('Empty media_url questions:', emptyMedia.length);
  if (emptyMedia.length > 0) {
    emptyMedia.forEach(m => console.log(`Empty media: [${m.quiz}] ${m.answer} (ID: ${m.qId})`));
  }

  console.log('Missing files on disk:', missingFiles.length);
  if (missingFiles.length > 0) {
    missingFiles.forEach(m => console.log(`Missing on disk: [${m.quiz}] ${m.path}`));
  }
}

checkAllQuizzes();
