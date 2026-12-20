const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env.local', 'utf8');
let url = '', key = '';
envFile.split('\n').forEach(line => {
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = line.split('=')[1].trim();
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = line.split('=')[1].trim();
});

const supabase = createClient(url, key);

async function listAll() {
  const { data, error } = await supabase.from('architecture_catalog').select('id, data').order('created_at', { ascending: false });
  if (error) { console.error(error); return; }
  
  const results = data.map((r, i) => {
    const d = r.data || {};
    return {
      index: i + 1,
      id: r.id,
      name: d.building_name || d.display_name || '',
      city: d.city || '',
      state_region: d.state_region || '',
      country: d.country || ''
    };
  });

  fs.writeFileSync('scripts/catalog_locations_current.json', JSON.stringify(results, null, 2));
  console.log(`Saved ${results.length} buildings to scripts/catalog_locations_current.json`);
}

listAll();
