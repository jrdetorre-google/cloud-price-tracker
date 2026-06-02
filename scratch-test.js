const scraper = require('./server/scraper');
const axios = require('axios');

async function runTest() {
  const urls = [
    'https://www.amazon.es/gp/product/B09CQHC29Z/',
    'https://es.wallapop.com/item/sigma-24mm-1-4-1057242002'
  ];
  
  for (const url of urls) {
    console.log(`\nPrueba de scraping para URL: ${url}`);
    try {
      const data = await scraper.scrapeProduct(url);
      console.log("Resultado del Scraping:");
      console.log(JSON.stringify(data, null, 2));
    } catch (err) {
      console.error("Error en la prueba de scraping:", err.message);
    }
  }
}

runTest();
