const axios = require('axios');
const cheerio = require('cheerio');

async function testAmazonTranslate() {
  const url = 'https://www.amazon.es/gp/product/B09CQHC29Z/';
  // URL de traducción de Google
  const translateUrl = `https://translate.google.com/translate?sl=auto&tl=es&u=${encodeURIComponent(url)}`;
  console.log(`Probando Google Translate para Amazon: ${url}`);
  try {
    const res = await axios.get(translateUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });

    const $ = cheerio.load(res.data);
    
    // Ver si hay un iframe
    const iframe = $('iframe');
    if (iframe.length) {
      console.log("¡Detectado iframe en Google Translate!");
      iframe.each((i, el) => {
        console.log(`Iframe ${i} src:`, $(el).attr('src'));
      });
    } else {
      console.log("No se detectó iframe directamente.");
    }

    // Busquemos si los selectores comunes de Amazon están presentes
    console.log("¿Contiene #productTitle?:", $('#productTitle').length > 0);
    console.log("¿Contiene .a-price?:", $('.a-price').length > 0);
    console.log("¿Contiene landingImage?:", $('#landingImage').length > 0);
    
    // Guardar los primeros 2000 caracteres para ver de qué se compone el HTML
    const sample = res.data.substring(0, 2000);
    console.log("\nMuestra de HTML de Google Translate (primeros 2000 caracteres):\n", sample);

  } catch (err) {
    console.error("Error en Amazon Translate:", err.message);
  }
}

testAmazonTranslate();
