const fs = require('fs');
const content = fs.readFileSync('components/Navbar.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('pending_quiz_attempt') || l.includes('claim') || l.includes('quiz_guest_id') || l.includes('openAuth')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
