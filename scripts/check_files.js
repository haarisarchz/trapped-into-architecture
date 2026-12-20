const fs = require('fs');

const files = [
  'public/quizzes/centre-pompidou.jpg',
  'public/quizzes/centre-pompidou-2.jpg',
  'public/quizzes/iim-ahmedabad-louis-kahn.jpg',
  'public/quizzes/iim-ahmedabad-louis-kahn-2.jpg',
  'public/quizzes/centre-for-development-studies-baker.jpg',
  'public/quizzes/centre-for-development-studies-baker-2.jpg',
  'public/quizzes/iim-bangalore-doshi.jpg',
  'public/quizzes/iim-bangalore-doshi-2.jpg'
];

files.forEach(f => {
  if (fs.existsSync(f)) {
    const stat = fs.statSync(f);
    console.log(`${f}: ${stat.size} bytes`);
  } else {
    console.log(`${f}: NOT FOUND`);
  }
});
