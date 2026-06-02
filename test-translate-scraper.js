const axios = require('axios');
const cheerio = require('cheerio');
const scraper = require('./server/scraper');

// Re-implement the parsing logic locally for testing to see if it works with Translate HTML
function parsePrice(priceStr) {
  if (!priceStr) return null;
  let cleanStr = priceStr.replace(/[€$£\s]/g, '');
  const hasCommaDecimal = /, [0-9]{2}$/.test(cleanStr) || (cleanStr.includes(',') && !cleanStr.includes('.') && cleanStr.indexOf(',') === cleanStr.length - 3);
  if (hasCommaDecimal) {
    cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
  } else {
    cleanStr = cleanStr.replace(/,/g, '');
  }
  const parsed = parseFloat(cleanStr);
  return isNaN(parsed) ? null : parsed;
}

async function testTranslateScrape() {
  const url = 'https://www.amazon.es/gp/product/B09CQHC29Z/';
  const translateUrl = `https://translate.google.com/translate?sl=auto&tl=es&u=${encodeURIComponent(url)}`;
  
  console.log("Fetching via Google Translate...");
  const response = await axios.get(translateUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    }
  });
  
  const html = response.data;
  const $ = cheerio.load(html);
  
  // 1. Título
  let title = $('#productTitle').text().trim() || 
              $('#title').text().trim() || 
              $('meta[property="og:title"]').attr('content');
              
  if (!title) {
    title = $('h1').first().text().trim();
  }

  // 2. Precio
  function extractPriceFromElement($, container) {
    if (!container || container.length === 0) return null;
    
    // 1. Intentar con .a-offscreen dentro del contenedor
    const offscreen = container.find('.a-offscreen').first().text().trim();
    if (offscreen) {
      const price = parsePrice(offscreen);
      if (price) return price;
    }
    
    // 2. Intentar con .a-price dentro del contenedor (el texto completo)
    const aPrice = container.find('.a-price').first().text().trim();
    if (aPrice) {
      const price = parsePrice(aPrice);
      if (price) return price;
    }
    
    // 3. Intentar combinando .a-price-whole y .a-price-fraction
    const wholeEl = container.find('.a-price-whole').first();
    if (wholeEl.length) {
      const wholeText = wholeEl.text().trim().replace(/[,.]/g, '');
      const fractionEl = wholeEl.parent().find('.a-price-fraction').first();
      const fractionText = fractionEl.length ? fractionEl.text().trim() : '00';
      if (wholeText) {
        const price = parseFloat(`${wholeText}.${fractionText}`);
        if (price) return price;
      }
    }
    
    // 4. Intentar con el texto propio del contenedor
    const containerText = container.text().trim();
    if (containerText) {
      const price = parsePrice(containerText);
      if (price) return price;
    }
    
    return null;
  }

  let currentPrice = null;
  const priceContainers = [
    '#apex_desktop_newAccordionRow',
    '#newAccordionRow',
    '#corePriceDisplay_desktop_feature_div',
    '#corePrice_feature_div',
    '#corePriceToPay_feature_div',
    '#price_inside_buybox',
    '#newBuyBoxPrice',
    '.priceToPay'
  ];

  console.log("=== EVALUATING PRICE CONTAINERS ===");
  for (const selector of priceContainers) {
    const container = $(selector).first();
    if (container.length) {
      // Validar si el contenedor está dentro de suscripción o usado
      const parentHTML = container.parents().map((idx, p) => {
        const id = $(p).attr('id') || '';
        const cls = $(p).attr('class') || '';
        return `${id} ${cls}`;
      }).get().join(' ');

      const isSns = parentHTML.includes('sns') || parentHTML.includes('subscription') || parentHTML.includes('Sns');
      const isUsed = parentHTML.includes('used') || parentHTML.includes('Used') || parentHTML.includes('secondhand');
      
      if ((selector === '#corePriceDisplay_desktop_feature_div' || selector === '#corePrice_feature_div' || selector === '.priceToPay') && (isSns || isUsed)) {
        console.log(`  Skipping container "${selector}" due to SNS/Used exclusion.`);
        continue;
      }
      
      const price = extractPriceFromElement($, container);
      if (price) {
        currentPrice = price;
        console.log(`  🎯 SUCCESS: Price found in container "${selector}" -> ${currentPrice}`);
        break;
      }
    }
  }
  console.log("====================================");

  // 3. Imagen
  let image = '';
  const imgSelectors = [
    '#landingImage',
    '#imgBlkFront',
    '#main-image-container img',
    '#imgTagWrapperId img'
  ];

  for (const selector of imgSelectors) {
    const imgEl = $(selector);
    if (imgEl.length) {
      image = imgEl.attr('data-old-hires') || imgEl.attr('src');
      const dynamicImageStr = imgEl.attr('data-a-dynamic-image');
      if (!image && dynamicImageStr) {
        try {
          const dynamicImages = JSON.parse(dynamicImageStr);
          image = Object.keys(dynamicImages)[0];
        } catch (e) {}
      }
      if (image) break;
    }
  }

  if (!image) {
    image = $('meta[property="og:image"]').attr('content') || 
            $('meta[name="twitter:image"]').attr('content');
  }

  console.log("\n=== HUNTING FOR PRICE 28 AND 32 IN THE HTML ===");
  // Print all elements with class a-price and their surrounding text or attributes
  $('.a-price').each((i, el) => {
    const text = $(el).text().trim().replace(/\s+/g, ' ');
    const offscreen = $(el).find('.a-offscreen').text().trim();
    const whole = $(el).find('.a-price-whole').text().trim();
    const fraction = $(el).find('.a-price-fraction').text().trim();
    
    // Find parent element ID or class for context
    let context = '';
    let parent = $(el).parent();
    for (let depth = 0; depth < 4 && parent.length; depth++) {
      const id = parent.attr('id') ? '#' + parent.attr('id') : '';
      const cls = parent.attr('class') ? '.' + parent.attr('class').split(' ').join('.') : '';
      if (id || cls) {
        context = `${id}${cls} > ` + context;
      }
      parent = parent.parent();
    }
    
    console.log(`a-price match ${i}:`);
    console.log(`  Context: ${context}`);
    console.log(`  Text: "${text}"`);
    console.log(`  Offscreen: "${offscreen}"`);
    console.log(`  Whole/Fraction: "${whole}" / "${fraction}"`);
  });
  console.log("================================================\n");
}

testTranslateScrape();
