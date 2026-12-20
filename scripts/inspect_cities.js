const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env.local', 'utf8');
let url = '', key = '';
envFile.split('\n').forEach(line => {
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = line.split('=')[1].trim();
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = line.split('=')[1].trim();
});

const supabase = createClient(url, key);

async function inspect() {
  const { data, error } = await supabase.from('architecture_catalog').select('id, data').order('created_at', { ascending: false });
  if (error) { console.error(error); return; }
  console.log('Total catalog rows:', data.length);
  
  const citiesWithComma = [];
  const stateValues = [];
  data.forEach((r, idx) => {
    const d = r.data || {};
    const city = d.city || '';
    const state = d.state_region || d.state || '';
    const country = d.country || '';
    const name = d.building_name || d.display_name || '';
    if (city.includes(',')) {
      citiesWithComma.push({ id: r.id, idx: idx+1, name, city, state, country });
    }
    if (state) {
      stateValues.push({ name, state });
    }
  });

  console.log(`Rows where city contains a comma (${citiesWithComma.length} rows):`);
  citiesWithComma.forEach(c => {
    console.log(`${c.idx}. [${c.name}] City: "${c.city}" -> State: "${c.state}" (Country: ${c.country})`);
  });

  console.log(`\nRows that currently have a state/region value (${stateValues.length} rows):`);
  stateValues.forEach(s => console.log(`- ${s.name}: "${s.state}"`));
}

inspect();
