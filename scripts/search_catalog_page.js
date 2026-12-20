const fs = require('fs');
const content = fs.readFileSync('app/admin/catalog/page.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('pompidou') || l.includes('ahmedabad') || l.includes('STANDARDIZED')) {
    console.log((i+1) + ': ' + l);
  }
});
