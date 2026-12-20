const https = require('https');

const categories = [
  'Category:Fallingwater',
  'Category:Robie House',
  'Category:Villa Savoye',
  'Category:Barcelona Pavilion',
  'Category:Sydney Opera House',
  'Category:Salk Institute for Biological Studies',
  'Category:Ibaraki Kasugaoka Church',
  'Category:Church of the Light'
];

async function checkCategory(cat) {
  return new Promise((resolve) => {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=' + encodeURIComponent(cat) + '&cmtype=file&cmlimit=30&format=json';
    https.get(url, { headers: { 'User-Agent': 'TI2A-ArchitecturalDrawings/1.0 (info@trappedintoarchitecture.com)' } }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ cat, files: (json.query?.categorymembers || []).map(m => m.title) });
        } catch (e) {
          resolve({ cat, files: [] });
        }
      });
    }).on('error', () => resolve({ cat, files: [] }));
  });
}

async function run() {
  for (const c of categories) {
    const r = await checkCategory(c);
    console.log(`\n=== ${c} (${r.files.length} files) ===`);
    r.files.forEach(f => console.log('  ', f));
  }
}
run();
