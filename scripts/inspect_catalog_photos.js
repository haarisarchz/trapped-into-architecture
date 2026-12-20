const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function inspectCatalog() {
  const { data: cols } = await supabase.from('catalog_columns').select('*').order('order_index', { ascending: true });
  console.log('Columns in catalog_columns:', cols?.map(c => `${c.id} (${c.title})`));

  const { data: buildings } = await supabase.from('architecture_catalog').select('id, building_name, architect, architect_photo, building_photo').limit(10);
  console.log('\nSample 10 buildings in architecture_catalog:');
  buildings?.forEach(b => {
    console.log(`- ${b.building_name} | Arch: ${b.architect} | ArchPhoto: ${b.architect_photo} | BldPhoto: ${b.building_photo}`);
  });

  const { data: allBuildings } = await supabase.from('architecture_catalog').select('id, building_name, architect, architect_photo');
  const withPhoto = allBuildings?.filter(b => b.architect_photo && b.architect_photo.trim() !== '');
  console.log(`\nBuildings with architect_photo: ${withPhoto?.length} out of ${allBuildings?.length}`);
}

inspectCatalog();
