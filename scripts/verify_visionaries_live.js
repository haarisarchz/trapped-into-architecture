const https = require('https');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

function checkUrl(urlPath) {
  return new Promise((resolve) => {
    const fullUrl = `https://www.trappedintoarchitecture.com${urlPath}`;
    https.get(fullUrl, (res) => {
      resolve({ path: urlPath, statusCode: res.statusCode });
    }).on('error', (e) => {
      resolve({ path: urlPath, error: e.message });
    });
  });
}

async function run() {
  const { data: questions } = await supabase.from('quiz_questions').select('*').eq('quiz_id', 'f16fdc77-927e-4532-b426-ea674f156695');
  console.log('Testing', questions.length, 'questions on trappedintoarchitecture.com ...');
  
  for (const q of questions) {
    const res = await checkUrl(q.media_url);
    if (res.statusCode !== 200) {
      console.log(`FAILED [${res.statusCode}] for Q ${q.correct_answer}: ${q.media_url}`);
    } else {
      console.log(`OK [200]: ${q.correct_answer}`);
    }
  }
}
run();
