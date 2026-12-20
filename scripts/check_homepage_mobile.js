const fs = require('fs');
const content = fs.readFileSync('app/page.tsx', 'utf8');
const lines = content.split('\n');
console.log('Homepage lines:', lines.length);
lines.forEach((l, i) => {
  if (l.includes('overflow-x') || l.includes('min-w') || (l.includes('grid-cols') && i < 200)) {
    console.log((i+1) + ': ' + l.trim());
  }
});
