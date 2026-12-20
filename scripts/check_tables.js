const fs = require('fs');
const content = fs.readFileSync('components/admin/QuizEditor.tsx', 'utf8');
const matches = content.match(/\.from\(['"][a-zA-Z0-9_-]+['"]\)/g);
console.log(matches);
