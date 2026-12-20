const fs = require('fs');
const content = fs.readFileSync('app/quizzes/[slug]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('challenger') || l.includes('searchParams') || l.includes('useSearchParams')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
