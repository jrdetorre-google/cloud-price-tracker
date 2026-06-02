const axios = require('axios');

async function testAllOrigins() {
  const url = 'https://www.amazon.es/gp/product/B09CQHC29Z/';
  const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
  console.log(`Probando AllOrigins para: ${url}`);
  try {
    const res = await axios.get(proxyUrl);
    console.log("AllOrigins Status:", res.status);
    console.log("AllOrigins Content Length:", res.data.contents.length);
    console.log("Contiene CAPTCHA?:", res.data.contents.includes('CaptchaRedirect') || res.data.contents.includes('validateCaptcha'));
    console.log("Contiene título de Amazon?:", res.data.contents.includes('productTitle'));
  } catch (err) {
    console.error("Error en AllOrigins:", err.message);
  }
}

async function testGoogleTranslate() {
  const url = 'https://www.amazon.es/gp/product/B09CQHC29Z/';
  // URL de traducción de Google
  const proxyUrl = `https://translate.google.com/translate?sl=en&tl=es&u=${encodeURIComponent(url)}`;
  console.log(`\nProbando Google Translate para: ${url}`);
  try {
    const res = await axios.get(proxyUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });
    console.log("Google Translate Status:", res.status);
    console.log("Google Translate Content Length:", res.data.length);
  } catch (err) {
    console.error("Error en Google Translate:", err.message);
  }
}

async function run() {
  await testAllOrigins();
  await testGoogleTranslate();
}

run();
