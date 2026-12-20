const https = require('https');

const IMAGES = [
  '/architect-photos/frank-lloyd-wright.jpg',
  '/architect-photos/le-corbusier.jpg',
  '/architect-photos/ludwig-mies-van-der-rohe.jpg',
  '/architect-photos/antoni-gaudi.jpg',
  '/architect-photos/zaha-hadid.jpg',
  '/architect-photos/frank-gehry.jpg',
  '/architect-photos/i-m-pei.jpg',
  '/architect-photos/norman-foster.jpg',
  '/architect-photos/santiago-calatrava.jpg',
  '/architect-photos/jorn-utzon.jpg',
  '/architect-photos/tadao-ando.jpg',
  '/architect-photos/louis-kahn.jpg',
  '/architect-photos/renzo-piano.jpg',
  '/architect-photos/eero-saarinen.jpg',
  '/architect-photos/oscar-niemeyer.jpg',
  '/architect-photos/alvar-aalto.jpg',
  '/architect-photos/philip-johnson.jpg',
  '/architect-photos/jean-nouvel.jpg',
  '/architect-photos/richard-rogers.jpg',
  '/architect-photos/herzog-de-meuron.jpg',
  '/architect-photos/b-v-doshi.jpg',
  '/architect-photos/charles-correa.jpg',
  '/architect-photos/laurie-baker.jpg',
  '/architect-photos/peter-zumthor.jpg',
  '/architect-photos/kenzo-tange.jpg',
  '/architect-photos/frei-otto.jpg',
  '/architect-photos/toyo-ito.jpg',
  '/architect-photos/sanaa.jpg',
  '/architect-photos/raj-rewal.jpg',
  '/architect-photos/fariborz-sahba.jpg',
  '/architect-photos/roger-anger.jpg',
  '/architect-photos/rem-koolhaas.jpg'
];

function checkUrl(urlPath) {
  return new Promise((resolve) => {
    const fullUrl = `https://www.trappedintoarchitecture.com${urlPath}`;
    https.get(fullUrl, (res) => {
      resolve({ path: urlPath, statusCode: res.statusCode, contentType: res.headers['content-type'] });
    }).on('error', (e) => {
      resolve({ path: urlPath, error: e.message });
    });
  });
}

async function run() {
  console.log('Testing live images on https://www.trappedintoarchitecture.com ...');
  for (const img of IMAGES) {
    const res = await checkUrl(img);
    if (res.statusCode !== 200) {
      console.log(`FAILED [${res.statusCode}]: ${img}`);
    } else {
      console.log(`OK [200]: ${img}`);
    }
  }
}

run();
