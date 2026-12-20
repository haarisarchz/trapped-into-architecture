const fs = require('fs');
const content = fs.readFileSync('app/quizzes/[slug]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('Share') || l.includes('share') || l.includes('whatsapp') || l.includes('Scorecard') || l.includes('social')) {
    if (i > 1500 && i < 3500) {
      console.log((i+1) + ': ' + l.trim());
    }
  }
});
