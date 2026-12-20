const fs = require('fs');

// 1. Physically overwrite old files with -2.jpg files so that even if a URL has no -2, it serves the new photo
fs.copyFileSync('public/quizzes/centre-pompidou-2.jpg', 'public/quizzes/centre-pompidou.jpg');
fs.copyFileSync('public/quizzes/iim-ahmedabad-louis-kahn-2.jpg', 'public/quizzes/iim-ahmedabad-louis-kahn.jpg');
fs.copyFileSync('public/quizzes/centre-for-development-studies-baker-2.jpg', 'public/quizzes/centre-for-development-studies-baker.jpg');
fs.copyFileSync('public/quizzes/iim-bangalore-doshi-2.jpg', 'public/quizzes/iim-bangalore-doshi.jpg');

console.log('Successfully overwritten physical files in public/quizzes!');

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

async function syncAll() {
  // 2. Update architecture_catalog
  const { data: catRows } = await supabase.from('architecture_catalog').select('id, data');
  for (const row of catRows) {
    const d = { ...row.data };
    let changed = false;
    const bName = (d.building_name || d.display_name || '').toLowerCase();
    
    if (bName.includes('pompidou')) {
      d.building_photo = '/quizzes/centre-pompidou-2.jpg';
      changed = true;
    }
    if (bName.includes('ahmedabad')) {
      d.building_photo = '/quizzes/iim-ahmedabad-louis-kahn-2.jpg';
      changed = true;
    }
    if (bName.includes('centre for development studies')) {
      d.building_photo = '/quizzes/centre-for-development-studies-baker-2.jpg';
      changed = true;
    }
    if (bName.includes('bangalore')) {
      d.building_photo = '/quizzes/iim-bangalore-doshi-2.jpg';
      changed = true;
    }

    if (changed) {
      await supabase.from('architecture_catalog').update({ data: d }).eq('id', row.id);
      console.log('Updated catalog landmark:', d.display_name, '->', d.building_photo);
    }
  }

  // 3. Update all quiz_questions across all quizzes
  const { data: questions } = await supabase.from('quiz_questions').select('*');
  let qUpdated = 0;
  for (const q of questions) {
    let changed = false;
    let media = q.media_url;
    let ans = q.correct_answer;
    let opts = Array.isArray(q.options) ? [...q.options] : [];

    const replacements = [
      ['/quizzes/centre-pompidou.jpg', '/quizzes/centre-pompidou-2.jpg'],
      ['/quizzes/iim-ahmedabad-louis-kahn.jpg', '/quizzes/iim-ahmedabad-louis-kahn-2.jpg'],
      ['/quizzes/centre-for-development-studies-baker.jpg', '/quizzes/centre-for-development-studies-baker-2.jpg'],
      ['/quizzes/iim-bangalore-doshi.jpg', '/quizzes/iim-bangalore-doshi-2.jpg']
    ];

    replacements.forEach(([oldUrl, newUrl]) => {
      if (media === oldUrl) {
        media = newUrl;
        changed = true;
      }
      if (ans === oldUrl) {
        ans = newUrl;
        changed = true;
      }
      opts = opts.map(opt => {
        if (opt === oldUrl) {
          changed = true;
          return newUrl;
        }
        return opt;
      });
    });

    if (changed) {
      await supabase.from('quiz_questions').update({
        media_url: media,
        correct_answer: ans,
        options: opts
      }).eq('id', q.id);
      qUpdated++;
    }
  }

  console.log(`Updated ${qUpdated} questions across all quizzes in database.`);
}

syncAll();
