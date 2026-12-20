const fs = require('fs');
const content = fs.readFileSync('app/quizzes/[slug]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('currentOptions.map') || (l.includes('options.map') && i > 1500)) {
    console.log((i+1) + ': ' + l);
  }
});
