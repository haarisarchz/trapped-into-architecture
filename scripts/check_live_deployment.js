const https = require('https');

function fetchWithRedirect(url) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        let nextUrl = res.headers.location;
        if (nextUrl.startsWith('/')) {
          nextUrl = 'https://' + new URL(url).host + nextUrl;
        }
        console.log(`Redirect ${res.statusCode} from ${url} to ${nextUrl}`);
        fetchWithRedirect(nextUrl).then(resolve);
      } else {
        resolve({ url, statusCode: res.statusCode, headers: res.headers });
      }
    }).on('error', (e) => resolve({ url, error: e.message }));
  });
}

async function run() {
  const r = await fetchWithRedirect('https://trappedintoarchitecture.com/quizzes/centre-pompidou-2.jpg');
  console.log('Result:', r.statusCode, 'content-length:', r.headers?.['content-length']);
  const r2 = await fetchWithRedirect('https://trappedintoarchitecture.com/quizzes/iim-ahmedabad-louis-kahn-2.jpg');
  console.log('Result 2:', r2.statusCode, 'content-length:', r2.headers?.['content-length']);
}

run();
