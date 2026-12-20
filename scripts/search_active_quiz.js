const fs = require('fs');
const content = fs.readFileSync('app/quizzes/[slug]/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('gameStarted && !isGameOver') || l.includes('active question') || (l.includes('Navbar') && i > 2500)) {
    console.log((i+1) + ': ' + l.trim());
  }
});
