const axios = require('axios');
const cheerio = require('cheerio');

async function testWallapopTranslate() {
  const url = 'https://es.wallapop.com/item/sigma-24mm-1-4-1057242002';
  // URL de traducción de Google
  const translateUrl = `https://translate.google.com/translate?sl=auto&tl=es&u=${encodeURIComponent(url)}`;
  console.log(`Probando Google Translate para Wallapop: ${url}`);
  try {
    const res = await axios.get(translateUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });

    console.log("Wallapop Translate Status:", res.status);
    console.log("Wallapop Translate Content Length:", res.data.length);

    const $ = cheerio.load(res.data);
    
    // Ver si hay JSON-LD
    const ldJsonScripts = $('script[type="application/ld+json"]');
    console.log("JSON-LD scripts count:", ldJsonScripts.length);

    if (ldJsonScripts.length) {
      for (let i = 0; i < ldJsonScripts.length; i++) {
        try {
          const content = $(ldJsonScripts[i]).html();
          console.log(`Script ${i} starts with:`, content.substring(0, 200));
        } catch (e) {}
      }
    }

    // Ver si hay h1
    console.log("H1 text:", $('h1').first().text().trim());
    console.log("¿Contiene precio en clase detail?:", $('[class*="price"]').length > 0);

  } catch (err) {
    console.error("Error en Wallapop Translate:", err.message);
  }
}

testWallapopTranslate();
