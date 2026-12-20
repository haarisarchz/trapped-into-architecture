const fs = require('fs');
const content = fs.readFileSync('app/profile/[username]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('quiz_scores') || l.includes('quizStats') || l.includes('fetchQuizStats')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
