const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = 'https://bcifyymjfktabtsmocnc.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjaWZ5eW1qZmt0YWJ0c21vY25jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMzU2MDYsImV4cCI6MjA5NDcxMTYwNn0.FNk_rSL4FDQL0puOyc_0-xGXgEmqieZ-cmc6yYLNa2Y';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const ARCHITECT_PHOTO_MAP = {
  'frank lloyd wright': '/architect-photos/frank-lloyd-wright.jpg',
  'le corbusier': '/architect-photos/le-corbusier.jpg',
  'ludwig mies van der rohe': '/architect-photos/ludwig-mies-van-der-rohe.jpg',
  'mies van der rohe': '/architect-photos/ludwig-mies-van-der-rohe.jpg',
  'antoni gaudi': '/architect-photos/antoni-gaudi.jpg',
  'antoni gaudí': '/architect-photos/antoni-gaudi.jpg',
  'zaha hadid': '/architect-photos/zaha-hadid.jpg',
  'zaha hadid architects': '/architect-photos/zaha-hadid.jpg',
  'frank gehry': '/architect-photos/frank-gehry.jpg',
  'gehry partners': '/architect-photos/frank-gehry.jpg',
  'i. m. pei': '/architect-photos/i-m-pei.jpg',
  'i.m. pei': '/architect-photos/i-m-pei.jpg',
  'im pei': '/architect-photos/i-m-pei.jpg',
  'norman foster': '/architect-photos/norman-foster.jpg',
  'foster + partners': '/architect-photos/norman-foster.jpg',
  'foster and partners': '/architect-photos/norman-foster.jpg',
  'santiago calatrava': '/architect-photos/santiago-calatrava.jpg',
  'jorn utzon': '/architect-photos/jorn-utzon.jpg',
  'jørn utzon': '/architect-photos/jorn-utzon.jpg',
  'tadao ando': '/architect-photos/tadao-ando.jpg',
  'louis kahn': '/architect-photos/louis-kahn.jpg',
  'renzo piano': '/architect-photos/renzo-piano.jpg',
  'renzo piano building workshop': '/architect-photos/renzo-piano.jpg',
  'eero saarinen': '/architect-photos/eero-saarinen.jpg',
  'oscar niemeyer': '/architect-photos/oscar-niemeyer.jpg',
  'alvar aalto': '/architect-photos/alvar-aalto.jpg',
  'philip johnson': '/architect-photos/philip-johnson.jpg',
  'jean nouvel': '/architect-photos/jean-nouvel.jpg',
  'ateliers jean nouvel': '/architect-photos/jean-nouvel.jpg',
  'richard rogers': '/architect-photos/richard-rogers.jpg',
  'rogers stirk harbour': '/architect-photos/richard-rogers.jpg',
  'herzog & de meuron': '/architect-photos/herzog-de-meuron.jpg',
  'herzog and de meuron': '/architect-photos/herzog-de-meuron.jpg',
  'jacques herzog & pierre de meuron': '/architect-photos/herzog-de-meuron.jpg',
  'b. v. doshi': '/architect-photos/b-v-doshi.jpg',
  'b.v. doshi': '/architect-photos/b-v-doshi.jpg',
  'balkrishna doshi': '/architect-photos/b-v-doshi.jpg',
  'balkrishna v. doshi': '/architect-photos/b-v-doshi.jpg',
  'charles correa': '/architect-photos/charles-correa.jpg',
  'laurie baker': '/architect-photos/laurie-baker.jpg',
  'peter zumthor': '/architect-photos/peter-zumthor.jpg',
  'kenzo tange': '/architect-photos/kenzo-tange.jpg',
  'kenzō tange': '/architect-photos/kenzo-tange.jpg',
  'frei otto': '/architect-photos/frei-otto.jpg',
  'toyo ito': '/architect-photos/toyo-ito.jpg',
  'toyo ito & associates': '/architect-photos/toyo-ito.jpg',
  'sanaa': '/architect-photos/sanaa-sejima-nishizawa.jpg',
  'kazuyo sejima': '/architect-photos/sanaa-sejima-nishizawa.jpg',
  'kazuyo sejima & ryue nishizawa': '/architect-photos/sanaa-sejima-nishizawa.jpg',
  'sanaa (kazuyo sejima & ryue nishizawa)': '/architect-photos/sanaa-sejima-nishizawa.jpg',
  'raj rewal': '/architect-photos/raj-rewal.jpg',
  'fariborz sahba': '/architect-photos/fariborz-sahba.jpg',
  'roger anger': '/architect-photos/roger-anger.jpg',
  'rem koolhaas': '/architect-photos/rem-koolhaas.jpg',
  'oma': '/architect-photos/rem-koolhaas.jpg',
  'rem koolhaas (oma)': '/architect-photos/rem-koolhaas.jpg',
  'oma / rem koolhaas': '/architect-photos/rem-koolhaas.jpg'
};

async function checkCatalog() {
  const { data: rows } = await supabase.from('architecture_catalog').select('id, data');
  console.log(`Auditing ${rows.length} catalog buildings...`);

  let matchedCount = 0;
  let unmatched = [];

  for (const r of rows) {
    const archName = (r.data?.architect || '').toLowerCase().trim();
    let foundPhoto = null;

    for (const [key, photo] of Object.entries(ARCHITECT_PHOTO_MAP)) {
      if (archName.includes(key) || key.includes(archName)) {
        foundPhoto = photo;
        break;
      }
    }

    if (foundPhoto) {
      matchedCount++;
    } else {
      unmatched.push({ id: r.id, building: r.data?.building_name, architect: r.data?.architect });
    }
  }

  console.log(`Matched architects: ${matchedCount} / ${rows.length}`);
  console.log('Unmatched architects count:', unmatched.length);
  unmatched.forEach(u => console.log(`- Building: ${u.building} | Architect: ${u.architect}`));
}

checkCatalog();
