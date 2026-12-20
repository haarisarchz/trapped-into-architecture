const fs = require('fs');
const content = fs.readFileSync('components/Navbar.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('isMobileMenuOpen') || l.includes('mobileMenu') || l.includes('md:hidden')) {
    console.log((i+1) + ': ' + l.trim());
  }
});
