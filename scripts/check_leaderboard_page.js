const fs = require('fs');
const content = fs.readFileSync('app/leaderboard/profiles/page.tsx', 'utf8');
const lines = content.split('\n');
for (let i = 0; i < 40; i++) console.log((i+1) + ': ' + lines[i]);
