const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function testLeaderboard() {
  const { data: quizzes } = await supabase.from('quizzes').select('id, slug, title');
  
  console.log('=== TEST 1: "THIS QUIZ" LEADERBOARD (Iconic Buildings - 6cfa5430-2982-4108-b5e5-49e8034afd72) ===');
  const quizId = '6cfa5430-2982-4108-b5e5-49e8034afd72';

  for (const diff of ['easy', 'medium', 'hard']) {
    console.log(`\n--- Difficulty: ${diff.toUpperCase()} ---`);
    const diffValues = diff === 'easy' ? ['easy', 'popular'] : (diff === 'hard' ? ['hard', 'master'] : ['medium']);
    
    const { data } = await supabase
      .from('quiz_scores')
      .select('id, display_name, points, score, total_questions, difficulty, time_taken_seconds, created_at, user_id, guest_session_id, quiz_id')
      .in('difficulty', diffValues)
      .eq('quiz_id', quizId);

    const playerMap = new Map();
    for (const entry of data) {
      const key = entry.user_id 
        ? `user_${entry.user_id}` 
        : (entry.guest_session_id ? `guest_${entry.guest_session_id}` : `name_${entry.display_name}`);
      
      const existing = playerMap.get(key);
      if (!existing) {
        playerMap.set(key, entry);
      } else {
        const exAcc = (existing.total_questions || 10) > 0 ? (existing.score || 0) / (existing.total_questions || 10) : 0;
        const enAcc = (entry.total_questions || 10) > 0 ? (entry.score || 0) / (entry.total_questions || 10) : 0;
        if (
          (entry.points || 0) > (existing.points || 0) ||
          ((entry.points || 0) === (existing.points || 0) && enAcc > exAcc)
        ) {
          playerMap.set(key, entry);
        }
      }
    }

    const ranked = Array.from(playerMap.values()).map(entry => {
      const acc = (entry.total_questions || 10) > 0 
        ? Math.round(((entry.score || 0) / (entry.total_questions || 10)) * 100) 
        : 0;
      return { ...entry, acc };
    }).sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
      if (b.acc !== a.acc) return b.acc - a.acc;
      return (a.time_taken_seconds || 9999) - (b.time_taken_seconds || 9999);
    });

    ranked.slice(0, 10).forEach((entry, i) => {
      const isAdmin = entry.display_name === 'haaris.archz';
      console.log(`${i + 1}. ${entry.display_name.padEnd(20)} | Points: ${String(entry.points).padStart(5)} | Score: ${entry.score}/${entry.total_questions} | Time: ${entry.time_taken_seconds}s ${isAdmin ? '<<< [ADMIN PLACE]' : ''}`);
    });
  }

  console.log('\n\n=== TEST 2: "OVERALL QUIZZES" CUMULATIVE LEADERBOARD ===');
  for (const diff of ['easy', 'medium', 'hard']) {
    console.log(`\n--- Difficulty: ${diff.toUpperCase()} (Overall Standings) ---`);
    const diffValues = diff === 'easy' ? ['easy', 'popular'] : (diff === 'hard' ? ['hard', 'master'] : ['medium']);
    
    const { data } = await supabase
      .from('quiz_scores')
      .select('id, display_name, points, score, total_questions, difficulty, time_taken_seconds, created_at, user_id, guest_session_id, quiz_id')
      .in('difficulty', diffValues);

    const playerMap = new Map();
    for (const entry of data) {
      const key = entry.user_id 
        ? `user_${entry.user_id}` 
        : (entry.guest_session_id ? `guest_${entry.guest_session_id}` : `name_${entry.display_name}`);
      
      const existing = playerMap.get(key);
      if (!existing) {
        playerMap.set(key, {
          id: entry.id,
          display_name: entry.display_name,
          user_id: entry.user_id,
          guest_session_id: entry.guest_session_id,
          points: entry.points || 0,
          score: entry.score || 0,
          total_questions: entry.total_questions || 10,
          quizzes_played: new Set(entry.quiz_id ? [entry.quiz_id] : []),
          time_taken_seconds: entry.time_taken_seconds || 0
        });
      } else {
        existing.points += (entry.points || 0);
        existing.score += (entry.score || 0);
        existing.total_questions += (entry.total_questions || 10);
        if (entry.quiz_id) existing.quizzes_played.add(entry.quiz_id);
        existing.time_taken_seconds += (entry.time_taken_seconds || 0);
      }
    }

    const ranked = Array.from(playerMap.values()).map(p => ({
      ...p,
      quizzes_count: p.quizzes_played.size,
      acc: p.total_questions > 0 ? Math.round((p.score / p.total_questions) * 100) : 0
    })).sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
      if (b.acc !== a.acc) return b.acc - a.acc;
      return (a.time_taken_seconds || 9999) - (b.time_taken_seconds || 9999);
    });

    ranked.slice(0, 10).forEach((entry, i) => {
      const isAdmin = entry.display_name === 'haaris.archz';
      console.log(`${i + 1}. ${entry.display_name.padEnd(20)} | Cumulative PTS: ${String(entry.points).padStart(6)} | Quizzes: ${entry.quizzes_count} | Acc: ${entry.acc}% ${isAdmin ? '<<< [ADMIN OVERALL PLACE]' : ''}`);
    });
  }
}

testLeaderboard();
