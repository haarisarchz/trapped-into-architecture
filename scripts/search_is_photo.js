const fs = require('fs');
const content = fs.readFileSync('app/quizzes/[slug]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('isPhoto') && i > 1050) {
    console.log((i+1) + ': ' + l);
  }
});
