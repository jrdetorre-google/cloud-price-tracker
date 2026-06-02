const axios = require('axios');
const cheerio = require('cheerio');

// Perfiles de navegador de alta fidelidad para imitar un navegador real y reducir bloqueos de Amazon y otros WAFs
const BROWSER_PROFILES = [
  {
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    headers: {
      'sec-ch-ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"'
    }
  },
  {
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    headers: {
      'sec-ch-ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"'
    }
  },
  {
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0',
    headers: {
      'sec-ch-ua': '"Chromium";v="121", "Not(A:Brand";v="24", "Microsoft Edge";v="121"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"'
    }
  }
];

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Genera un conjunto completo de cabeceras de simulación de navegador real
 */
function getBrowserHeaders(url, isAmazon = false) {
  const profile = BROWSER_PROFILES[Math.floor(Math.random() * BROWSER_PROFILES.length)];
  
  const headers = {
    'User-Agent': profile.ua,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'Accept-Language': isAmazon ? 'es-ES,es;q=0.9,en;q=0.8' : 'es-ES,es;q=0.8,en-US;q=0.5,en;q=0.3',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'sec-fetch-dest': 'document',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-site': 'none',
    'sec-fetch-user': '?1',
    ...profile.headers
  };

  // Referer sutil y host para mayor autenticidad
  if (isAmazon) {
    const referers = [
      'https://www.google.com/',
      'https://www.google.es/',
      'https://www.amazon.es/'
    ];
    headers['Referer'] = referers[Math.floor(Math.random() * referers.length)];
    headers['Host'] = 'www.amazon.es';
  } else if (url.includes('wallapop.com')) {
    headers['Referer'] = 'https://www.google.com/';
    headers['Host'] = 'es.wallapop.com';
  }

  return headers;
}

/**
 * Normaliza y limpia una cadena de texto representando un precio a número flotante.
 * Ej: "124,99 €" -> 124.99, "EUR 1.500,00" -> 1500.00
 */
function parsePrice(priceStr) {
  if (!priceStr) return null;
  
  // Eliminar espacios, € y otros símbolos de moneda
  let cleanStr = priceStr.replace(/[€$£\s]/g, '');
  
  // Detectar formato europeo (coma para decimales, punto para miles) vs americano (punto decimal)
  // Si hay puntos y comas, o comas seguidas de 2 dígitos decimales
  const hasCommaDecimal = /, [0-9]{2}$/.test(cleanStr) || (cleanStr.includes(',') && !cleanStr.includes('.') && cleanStr.indexOf(',') === cleanStr.length - 3);
  
  if (hasCommaDecimal) {
    cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
  } else {
    // Caso estándar americano u otros donde se remueven comas de miles
    cleanStr = cleanStr.replace(/,/g, '');
  }
  
  const parsed = parseFloat(cleanStr);
  return isNaN(parsed) ? null : parsed;
}

/**
 * Obtiene el HTML de una URL de manera resiliente.
 */
async function fetchPageHtml(url) {
  const isAmazon = url.includes('amazon.') || url.includes('amzn.to') || url.includes('media-amazon');
  
  // Pequeño retardo aleatorio humano (1-2.5 segundos) antes de peticiones a Amazon/Wallapop para evitar rate-limits
  const delay = isAmazon ? (1000 + Math.random() * 1500) : (500 + Math.random() * 500);
  await sleep(delay);

  const headers = getBrowserHeaders(url, isAmazon);
  let html;

  try {
    const response = await axios.get(url, {
      headers,
      timeout: 10000 // 10 segundos timeout
    });

    html = response.data;
    // Comprobación explícita de CAPTCHA
    if (typeof html === 'string') {
      if (html.includes('api-services/CaptchaRedirect') || 
          html.includes('validateCaptcha') || 
          html.includes('Robot Check') ||
          html.includes('automated access') ||
          html.includes('Type the characters you see in this image')) {
        console.warn(`⚠️ Amazon ha devuelto una página de bloqueo de CAPTCHA para: ${url}`);
        throw new Error('Bloqueo por CAPTCHA de Amazon detectado.');
      }
    }
    return html;
  } catch (err) {
    console.warn(`⚠️ Intento directo fallido para ${url} (${err.message}). Reintentando a través del proxy de Google Translate...`);
    
    // Fallback: usar el traductor de Google como proxy de scraping de alta disponibilidad
    try {
      const translateUrl = `https://translate.google.com/translate?sl=auto&tl=es&u=${encodeURIComponent(url)}`;
      const response = await axios.get(translateUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
        },
        timeout: 15000 // 15 segundos timeout para el proxy
      });
      
      html = response.data;
      if (typeof html === 'string') {
        if (html.includes('CaptchaRedirect') || 
            html.includes('validateCaptcha') || 
            html.includes('Robot Check') || 
            html.includes('automated access') ||
            html.includes('Type the characters you see in this image')) {
          throw new Error('Bloqueo por CAPTCHA detectado también a través del proxy de traducción.');
        }
      }
      console.log(`✅ Recuperada página con éxito usando el proxy de Google Translate para: ${url}`);
      return html;
    } catch (proxyErr) {
      console.error(`❌ Falló también el proxy de Google Translate para: ${url}. Detalle:`, proxyErr.message);
      // Lanzamos el error original para que el flujo de fallback general (generateFallbackInfo) entre en juego si es necesario
      throw err;
    }
  }
}

/**
 * Genera un objeto de fallback mockeando de forma inteligente la información basada en la URL.
 */
function generateFallbackInfo(url, portal, errorMsg = '') {
  let title = 'Producto en Seguimiento';
  let image = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop'; // Excelente imagen por defecto
  
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    
    if (portal === 'wallapop' && pathParts.length > 0) {
      // De las URL tipo: es.wallapop.com/item/bicicleta-montana-98327429
      const slug = pathParts.find(p => p.includes('-') && !p.startsWith('item'));
      const fallbackSlug = pathParts[pathParts.length - 1];
      const selectedSlug = slug || fallbackSlug;
      if (selectedSlug) {
        // Limpiamos el slug (quitamos el ID numérico si está pegado al final)
        const nameParts = selectedSlug.split('-').filter(p => isNaN(p));
        if (nameParts.length > 0) {
          title = nameParts.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
        }
      }
      image = 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop'; // Imagen Wallapop/Segunda mano fallback
    } else if (portal === 'amazon') {
      // De URL tipo: amazon.es/Samsung-Galaxy-Smartphone-Versión-Española/dp/B09MNCDJJK
      const slug = pathParts.find(p => p.includes('-') && !p.includes('dp') && !p.includes('gp'));
      if (slug) {
        const nameParts = slug.split('-').slice(0, 5); // Tomamos las primeras 5 palabras
        title = nameParts.map(word => decodeURIComponent(word)).join(' ');
      }
      image = 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop'; // Imagen Amazon/Tech fallback
    }
  } catch (err) {
    console.error("No se pudo parsear el slug de la URL para fallback:", err.message);
  }

  return {
    title,
    currentPrice: null,
    image,
    portal,
    url,
    needsReview: true, // Avisa al cliente de que se requiere validación manual
    errorReason: errorMsg || 'Bloqueo temporal o CAPTCHA en el portal de origen'
  };
}

/**
 * Scraper específico para Amazon.
 */
function scrapeAmazonHtml(html, url) {
  const $ = cheerio.load(html);
  
  // 1. Título
  let title = $('#productTitle').text().trim() || 
              $('#title').text().trim() || 
              $('meta[property="og:title"]').attr('content');
              
  if (!title) {
    // Intentar buscar etiquetas h1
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

  for (const selector of priceContainers) {
    const container = $(selector).first();
    if (container.length) {
      // Validar si el contenedor está dentro de suscripción, usado o recomendados
      const parentHTML = container.parents().map((idx, p) => {
        const id = $(p).attr('id') || '';
        const cls = $(p).attr('class') || '';
        return `${id} ${cls}`;
      }).get().join(' ');

      const isSns = parentHTML.includes('sns') || parentHTML.includes('subscription') || parentHTML.includes('Sns');
      const isUsed = parentHTML.includes('used') || parentHTML.includes('Used') || parentHTML.includes('secondhand');
      const isRelated = parentHTML.includes('similar') || parentHTML.includes('recommend') || parentHTML.includes('carousel') || parentHTML.includes('rhf');
      
      if ((selector === '#corePriceDisplay_desktop_feature_div' || selector === '#corePrice_feature_div' || selector === '.priceToPay') && (isSns || isUsed || isRelated)) {
        continue;
      }
      
      const price = extractPriceFromElement($, container);
      if (price) {
        currentPrice = price;
        break;
      }
    }
  }

  // Fallback extremo: si seguimos sin precio y es absolutamente crítico, intentar con la clase genérica pero estrictamente limpia de SNS/Usado/Relacionados
  if (!currentPrice) {
    const genericPrices = $('span.a-price');
    for (let i = 0; i < genericPrices.length; i++) {
      const el = $(genericPrices[i]);
      const parentHTML = el.parents().map((idx, p) => {
        const id = $(p).attr('id') || '';
        const cls = $(p).attr('class') || '';
        return `${id} ${cls}`;
      }).get().join(' ');

      const isSns = parentHTML.includes('sns') || parentHTML.includes('subscription') || parentHTML.includes('Sns');
      const isUsed = parentHTML.includes('used') || parentHTML.includes('Used') || parentHTML.includes('secondhand');
      const isRelated = parentHTML.includes('similar') || parentHTML.includes('recommend') || parentHTML.includes('carousel') || parentHTML.includes('rhf');

      if (!isSns && !isUsed && !isRelated) {
        const price = extractPriceFromElement($, el);
        if (price) {
          currentPrice = price;
          break;
        }
      }
    }
  }

  // 3. Imagen del producto
  let image = '';
  
  // Atributos de imagen comunes en Amazon
  const imgSelectors = [
    '#landingImage',
    '#imgBlkFront',
    '#main-image-container img',
    '#imgTagWrapperId img'
  ];

  for (const selector of imgSelectors) {
    const imgEl = $(selector);
    if (imgEl.length) {
      // Intentar obtener de data-old-hires o src o data-a-dynamic-image
      image = imgEl.attr('data-old-hires') || imgEl.attr('src');
      
      const dynamicImageStr = imgEl.attr('data-a-dynamic-image');
      if (!image && dynamicImageStr) {
        try {
          const dynamicImages = JSON.parse(dynamicImageStr);
          image = Object.keys(dynamicImages)[0]; // Tomamos la resolución más alta
        } catch (e) {}
      }
      if (image) break;
    }
  }

  if (!image) {
    image = $('meta[property="og:image"]').attr('content') || 
            $('meta[name="twitter:image"]').attr('content');
  }

  // Si no se pudo raspar nada coherente, disparar error para ir a fallback
  if (!title || (!currentPrice && !image)) {
    throw new Error('Selectores de Amazon vacíos. Posible CAPTCHA.');
  }

  return {
    title,
    currentPrice,
    image,
    portal: 'amazon',
    url,
    needsReview: currentPrice === null // Pide review si no pudimos extraer el precio
  };
}

/**
 * Scraper específico para Wallapop.
 */
function scrapeWallapopHtml(html, url) {
  const $ = cheerio.load(html);

  // 1. Intentar por JSON-LD estructurado (Altamente fiable e ignorado por anti-scraping de clases CSS)
  const ldJsonScripts = $('script[type="application/ld+json"]');
  if (ldJsonScripts.length) {
    for (let i = 0; i < ldJsonScripts.length; i++) {
      try {
        const rawJson = $(ldJsonScripts[i]).html();
        const parsed = JSON.parse(rawJson);
        
        // El schema puede ser un objeto de Producto o una lista
        if (parsed['@type'] === 'Product' || parsed['@type'] === 'ItemPage') {
          const productObj = parsed['@type'] === 'Product' ? parsed : parsed.mainEntity;
          if (productObj) {
            const title = productObj.name || $('h1').text().trim();
            const currentPrice = productObj.offers ? parseFloat(productObj.offers.price || productObj.offers.priceSpecification?.price) : null;
            const image = productObj.image ? (Array.isArray(productObj.image) ? productObj.image[0] : productObj.image) : '';
            
            if (title && (currentPrice || image)) {
              return {
                title,
                currentPrice,
                image,
                portal: 'wallapop',
                url,
                needsReview: currentPrice === null
              };
            }
          }
        }
      } catch (err) {}
    }
  }

  // 2. Selectores HTML Convencionales (en caso de que falle JSON-LD)
  let title = $('h1').first().text().trim() || 
              $('meta[property="og:title"]').attr('content') ||
              $('title').text().trim();

  // Limpiar título de Wallapop si viene con el sufijo típico
  if (title) {
    title = title.replace(/\s*De segunda mano por\s*.*$/gi, '').trim();
  }

  let priceText = '';
  const priceSelectors = [
    '.ProductCardDetail__price',
    '.product-detail-price',
    '.item-detail-price',
    '[class*="price"]',
    'span.price'
  ];

  for (const selector of priceSelectors) {
    const el = $(selector).first();
    if (el.length) {
      priceText = el.text().trim();
      if (priceText) break;
    }
  }

  if (!priceText) {
    // Buscar en metadatos og:description que a veces contiene el precio
    const desc = $('meta[property="og:description"]').attr('content');
    if (desc) {
      const priceMatch = desc.match(/([0-9.,]+)\s*€/);
      if (priceMatch) {
        priceText = priceMatch[0];
      }
    }
  }

  const currentPrice = parsePrice(priceText);

  let image = $('meta[property="og:image"]').attr('content') || 
              $('meta[name="twitter:image"]').attr('content') || 
              $('.ProductCardDetail__image img').first().attr('src');

  if (!title || (!currentPrice && !image)) {
    throw new Error('Selectores de Wallapop vacíos. Posible CAPTCHA.');
  }

  return {
    title,
    currentPrice,
    image,
    portal: 'wallapop',
    url,
    needsReview: currentPrice === null
  };
}

/**
 * Punto de entrada principal para extraer información de un producto.
 */
async function scrapeProduct(url) {
  let portal = 'amazon';
  if (url.includes('wallapop.com')) {
    portal = 'wallapop';
  } else if (!url.includes('amazon.')) {
    // Si no es Amazon ni Wallapop, adivinar por dominio o por defecto Amazon
    if (url.includes('amzn.to') || url.includes('media-amazon')) {
      portal = 'amazon';
    } else {
      throw new Error('Portal no soportado. Debe ser un enlace de Amazon o Wallapop.');
    }
  }

  try {
    const html = await fetchPageHtml(url);
    
    if (portal === 'amazon') {
      return scrapeAmazonHtml(html, url);
    } else {
      return scrapeWallapopHtml(html, url);
    }
  } catch (err) {
    console.warn(`⚠️ Scraping directo fallido para ${portal} (${url}): ${err.message}. Generando fallback...`);
    return generateFallbackInfo(url, portal, err.message);
  }
}

module.exports = {
  scrapeProduct,
  parsePrice
};
