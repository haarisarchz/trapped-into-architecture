const fs = require('fs');
const content = fs.readFileSync('app/quizzes/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('setShowGuestGateModal') || l.includes('tia_guest_plays_count')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
