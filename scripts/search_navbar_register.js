const fs = require('fs');
const content = fs.readFileSync('components/Navbar.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('signUp') || l.includes('register') || l.includes('Create Account') || l.includes('handleRegister')) {
    if (i > 1500 && i < 2600) {
      console.log((i+1) + ': ' + l.trim());
    }
  }
});
