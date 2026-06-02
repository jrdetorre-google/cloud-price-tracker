const scraper = require('./server/scraper');
const axios = require('axios');

async function run() {
  const url = 'https://www.amazon.es/gp/product/B09CQHC29Z/';
  const translateUrl = `https://translate.google.com/translate?sl=auto&tl=es&u=${encodeURIComponent(url)}`;
  console.log("Fetching translated page...");
  try {
    const res = await axios.get(translateUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });
    
    console.log("Parsing with scraper.scrapeAmazonHtml...");
    const data = scraper.scrapeProduct(translateUrl); // Wait, scrapeProduct downloads internally. Let's call the specific HTML scraping directly.
    // Let's do it by loading the module and calling scrapeAmazonHtml.
    // Since scraper.js doesn't export scrapeAmazonHtml, let's read and invoke scrapeProduct directly but mock fetchPageHtml!
  } catch (err) {
    console.error(err);
  }
}

// Let's write a quick script that uses the actual scraper.js but we modify scraper.js to support the translate proxy fallback.
