const fs = require('fs');
const content = fs.readFileSync('app/quizzes/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('unclaimed') || l.includes('guest') || l.includes('GUEST')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
