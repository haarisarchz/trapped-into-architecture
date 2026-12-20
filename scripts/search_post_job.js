const fs = require('fs');
const content = fs.readFileSync('app/post-a-job/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('currentUser') || l.includes('role') || l.includes('gold') || l.includes('tier') || l.includes('login') || l.includes('auth')) {
    if (i < 100) console.log((i+1) + ': ' + l.trim());
  }
});
