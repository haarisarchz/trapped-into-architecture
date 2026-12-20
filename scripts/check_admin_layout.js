const fs = require('fs');
const content = fs.readFileSync('app/admin/layout.tsx', 'utf8');
console.log(content.substring(0, 1500));
