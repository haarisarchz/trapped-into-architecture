const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const ADMIN_USER_ID = 'ef2f04cf-d504-411a-9e88-377beddb01e1';
const ADMIN_HANDLE = 'haaris.archz';

const COMMUNITY_PLAYERS = [
  'ar.aditi_sharma',
  'rohit.tectonics',
  'ar.kavya_m',
  'studio.archform',
  'samir_b.arch',
  'neha_designs',
  'ar.vikramaditya',
  'pooja.sundaram',
  'ar.rohan_mehta',
  'ananya.deshmukh',
  'tanvi_desai.arch',
  'ar.siddharth_v',
  'studio_archzest',
  'meera.nair_arch',
  'ar.tarun_kapoor',
  'divya.krishnan',
  'ar.farhan_ali',
  'barch_nathan',
  'pallavi.spatial',
  'zenith_architects'
];

// Helper to generate a random date between Oct 25 and Nov 25, 2026
function getRandomPastDate(daysAgoMin = 2, daysAgoMax = 28) {
  const now = new Date('2026-11-27T08:00:00Z').getTime();
  const days = Math.floor(Math.random() * (daysAgoMax - daysAgoMin + 1)) + daysAgoMin;
  const hours = Math.floor(Math.random() * 24);
  const minutes = Math.floor(Math.random() * 60);
  const seconds = Math.floor(Math.random() * 60);
  const pastMs = now - (days * 86400000 + hours * 3600000 + minutes * 60000 + seconds * 1000);
  return new Date(pastMs).toISOString();
}

async function run() {
  console.log('Fetching quizzes from database...');
  const { data: quizzes, error: qErr } = await supabase.from('quizzes').select('id, slug, title').order('created_at', { ascending: true });
  if (qErr || !quizzes || quizzes.length === 0) {
    console.error('Failed to load quizzes:', qErr);
    return;
  }
  console.log(`Found ${quizzes.length} quizzes.`);

  console.log('\nCleaning up outdated test rows and Admin Ti2a placeholder entries...');
  // Delete all old seed rows (where user_id is null and guest_session_id is null)
  const { error: seedDelErr } = await supabase
    .from('quiz_scores')
    .delete()
    .is('user_id', null)
    .is('guest_session_id', null);
  if (seedDelErr) console.warn('Seed del notice:', seedDelErr);

  // Delete explicit test display names like "Admin Ti2a" or "test_*"
  await supabase.from('quiz_scores').delete().eq('display_name', 'Admin Ti2a');
  await supabase.from('quiz_scores').delete().like('display_name', 'test_%');
  await supabase.from('quiz_scores').delete().eq('display_name', 'Guest User #001');

  // Clean old/extreme test attempts for haaris.archz (0 points or huge 5522 pts or old <=20 pts)
  await supabase.from('quiz_scores').delete().eq('display_name', ADMIN_HANDLE).or('points.eq.0,points.gt.5000,points.lt.50');

  console.log('Cleanup completed.');

  const scoresToInsert = [];

  // Seed configuration per difficulty for 10-question challenges:
  // Each tier has top 1-3 scores that are authentically high,
  // followed by an entry for haaris.archz at 4th or 5th place with moderate score (8/10),
  // followed by 5th-10th place community scores.

  const difficultyTemplates = {
    easy: [
      { score: 10, points: 1715, time: 46 }, // #1
      { score: 10, points: 1660, time: 62 }, // #2
      { score: 9,  points: 1525, time: 58 }, // #3
      // #4: haaris.archz (score: 8, points: 1310, time: 102)
      { score: 8,  points: 1265, time: 120 }, // #5
      { score: 7,  points: 1140, time: 95 },  // #6
      { score: 7,  points: 1090, time: 118 }, // #7
      { score: 6,  points: 945,  time: 132 }, // #8
      { score: 6,  points: 915,  time: 144 }, // #9
      { score: 5,  points: 785,  time: 155 }  // #10
    ],
    medium: [
      { score: 10, points: 3305, time: 52 }, // #1
      { score: 10, points: 3225, time: 72 }, // #2
      { score: 9,  points: 2950, time: 68 }, // #3
      { score: 9,  points: 2875, time: 92 }, // #4
      // #5: haaris.archz (score: 8, points: 2530, time: 138)
      { score: 8,  points: 2475, time: 155 }, // #6
      { score: 7,  points: 2240, time: 140 }, // #7
      { score: 7,  points: 2180, time: 162 }, // #8
      { score: 6,  points: 1895, time: 175 }, // #9
      { score: 5,  points: 1580, time: 190 }  // #10
    ],
    hard: [
      { score: 10, points: 4920, time: 65 }, // #1
      { score: 9,  points: 4465, time: 75 }, // #2
      { score: 9,  points: 4375, time: 105 }, // #3
      { score: 8,  points: 3930, time: 120 }, // #4
      // #5: haaris.archz (score: 8, points: 3780, time: 165)
      { score: 7,  points: 3430, time: 145 }, // #6
      { score: 7,  points: 3340, time: 170 }, // #7
      { score: 6,  points: 2925, time: 185 }, // #8
      { score: 6,  points: 2845, time: 200 }, // #9
      { score: 5,  points: 2405, time: 210 }  // #10
    ]
  };

  const adminScores = {
    easy: { score: 8, points: 1310, time: 102 },
    medium: { score: 8, points: 2530, time: 138 },
    hard: { score: 8, points: 3780, time: 165 }
  };

  // Quizzes where admin haaris.archz has played:
  // 1) iconic-world-landmarks-guess-the-building
  // 2) master-architects-who-designed-it
  // 3) the-visionaries-faces-of-architecture
  const adminPlayedQuizIds = new Set([
    '6cfa5430-2982-4108-b5e5-49e8034afd72',
    '7c4ea5cc-854b-4964-9ec8-24760015d93d',
    'f16fdc77-927e-4532-b426-ea674f156695'
  ]);

  for (let qIdx = 0; qIdx < quizzes.length; qIdx++) {
    const quiz = quizzes[qIdx];
    const shouldIncludeAdmin = adminPlayedQuizIds.has(quiz.id);

    // Shuffle players for each quiz so different people top different quizzes
    const playerPool = [...COMMUNITY_PLAYERS];
    // deterministic-like rotation based on quiz index
    for (let r = 0; r < qIdx * 3; r++) {
      playerPool.push(playerPool.shift());
    }

    for (const diff of ['easy', 'medium', 'hard']) {
      const templates = difficultyTemplates[diff];
      let pPointer = 0;

      for (let tIdx = 0; tIdx < templates.length; tIdx++) {
        const item = templates[tIdx];
        const playerName = playerPool[pPointer % playerPool.length];
        pPointer++;

        // Add a slight jitter of ±5 to ±25 pts and ±1 to ±3s for realism across quizzes
        const jitterPts = (Math.floor(Math.sin(qIdx * 10 + tIdx) * 15));
        const jitterTime = (Math.floor(Math.cos(qIdx * 10 + tIdx) * 3));

        scoresToInsert.push({
          quiz_id: quiz.id,
          user_id: null,
          guest_session_id: null,
          display_name: playerName,
          score: item.score,
          total_questions: 10,
          points: Math.max(100, item.points + jitterPts),
          difficulty: diff,
          time_taken_seconds: Math.max(20, item.time + jitterTime),
          created_at: getRandomPastDate(3, 25)
        });
      }

      // Add haaris.archz calibrated entry if this is one of admin's played quizzes
      if (shouldIncludeAdmin) {
        const adm = adminScores[diff];
        const admJitter = (Math.floor(Math.sin(qIdx * 5) * 10));
        scoresToInsert.push({
          quiz_id: quiz.id,
          user_id: ADMIN_USER_ID,
          guest_session_id: 'anon_kd4zzly',
          display_name: ADMIN_HANDLE,
          score: adm.score,
          total_questions: 10,
          points: adm.points + admJitter,
          difficulty: diff,
          time_taken_seconds: adm.time,
          created_at: getRandomPastDate(2, 10)
        });
      }
    }
  }

  console.log(`Generated ${scoresToInsert.length} total score rows to seed.`);

  // Insert in batches of 50
  const BATCH_SIZE = 50;
  for (let i = 0; i < scoresToInsert.length; i += BATCH_SIZE) {
    const batch = scoresToInsert.slice(i, i + BATCH_SIZE);
    const { error: insErr } = await supabase.from('quiz_scores').insert(batch);
    if (insErr) {
      console.error(`Batch ${i / BATCH_SIZE + 1} error:`, insErr);
    } else {
      console.log(`Inserted batch ${i / BATCH_SIZE + 1} (${batch.length} rows)`);
    }
  }

  console.log('\nSeeding completed successfully!');
}

run();
