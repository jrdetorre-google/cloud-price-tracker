const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const db = require('./db');
const scraper = require('./scraper');
const mailer = require('./mailer');
const sms = require('./sms');
const scheduler = require('./scheduler');

// Cargar variables de entorno desde .env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Configurar middlewares
app.use(cors());
app.use(express.json());

// --- ENDPOINTS DE PRODUCTOS ---

/**
 * Obtener todos los productos.
 */
app.get('/api/products', async (req, res) => {
  try {
    const products = await db.getProducts();
    res.json(products);
  } catch (err) {
    console.error("Error obteniendo productos:", err);
    res.status(500).json({ error: "No se pudieron obtener los productos de la base de datos." });
  }
});

/**
 * Obtener un producto por ID.
 */
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.getProduct(req.params.id);
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: "Error obteniendo el detalle del producto." });
  }
});

/**
 * Registrar un nuevo producto para seguimiento (Scrapea inicialmente la URL).
 */
app.post('/api/products', async (req, res) => {
  const { url, targetPrice } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: "La URL del producto es obligatoria." });
  }
  if (targetPrice === undefined || isNaN(parseFloat(targetPrice))) {
    return res.status(400).json({ error: "El precio objetivo debe ser un número válido." });
  }

  try {
    console.log(`🔍 Iniciando análisis del enlace: ${url}`);
    const scrapedData = await scraper.scrapeProduct(url);
    
    // Si no pudimos extraer el precio actual, lo ponemos a 0 provisionalmente
    const currentPrice = scrapedData.currentPrice !== null ? scrapedData.currentPrice : 0;

    const productToSave = {
      url: scrapedData.url,
      title: scrapedData.title,
      image: scrapedData.image,
      portal: scrapedData.portal,
      initialPrice: currentPrice,
      currentPrice: currentPrice,
      targetPrice: parseFloat(targetPrice),
      needsReview: scrapedData.needsReview || false,
      errorReason: scrapedData.errorReason || '',
      priceHistory: [
        { date: new Date().toISOString(), price: currentPrice }
      ]
    };

    const savedProduct = await db.addProduct(productToSave);
    console.log(`✅ Producto registrado exitosamente con ID: ${savedProduct.id}`);
    res.status(201).json(savedProduct);
  } catch (err) {
    console.error("Error agregando producto:", err.message);
    res.status(500).json({ error: err.message || "Fallo en el servidor al intentar agregar el producto." });
  }
});

/**
 * Actualizar campos de un producto (como precio objetivo o corregir campos del fallback).
 */
app.put('/api/products/:id', async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    const product = await db.getProduct(id);
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });

    // Si se actualiza el precio actual, agregarlo al historial
    if (updates.currentPrice !== undefined && updates.currentPrice !== product.currentPrice) {
      const history = product.priceHistory || [];
      history.push({
        date: new Date().toISOString(),
        price: parseFloat(updates.currentPrice)
      });
      updates.priceHistory = history;
    }

    // Si el usuario edita los metadatos y guarda, se asume que ya no necesita revisión
    if (updates.needsReview !== undefined) {
      updates.needsReview = updates.needsReview;
    } else if (updates.title || updates.currentPrice) {
      updates.needsReview = false;
      updates.errorReason = '';
    }

    const updatedProduct = await db.updateProduct(id, updates);
    res.json(updatedProduct);
  } catch (err) {
    console.error("Error actualizando producto:", err);
    res.status(500).json({ error: "Error interno al actualizar el producto." });
  }
});

/**
 * Eliminar un producto.
 */
app.delete('/api/products/:id', async (req, res) => {
  try {
    await db.deleteProduct(req.params.id);
    res.json({ success: true, message: "Producto eliminado con éxito." });
  } catch (err) {
    res.status(500).json({ error: "Fallo al eliminar el producto." });
  }
});

// --- ENDPOINTS DE CONFIGURACIÓN ---

/**
 * Obtener ajustes del usuario (ej: correo destinatario).
 */
app.get('/api/settings', async (req, res) => {
  try {
    const settings = await db.getSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: "Error obteniendo los ajustes." });
  }
});

/**
 * Guardar ajustes del usuario.
 */
app.post('/api/settings', async (req, res) => {
  try {
    const settings = await db.updateSettings(req.body);
    
    // Si se actualizó el intervalo en minutos, sincronizarlo automáticamente con Cloud Scheduler
    if (req.body.trackingIntervalMinutes !== undefined) {
      await scheduler.updateCloudSchedulerSchedule(req.body.trackingIntervalMinutes);
    }
    
    res.json(settings);
  } catch (err) {
    console.error("Error guardando los ajustes:", err);
    res.status(500).json({ error: "Error guardando los ajustes." });
  }
});

/**
 * Enviar correo de prueba (Deshabilitado: No hay servidor de correo).
 */
app.post('/api/settings/test-email', async (req, res) => {
  res.status(400).json({ error: "El servicio de notificaciones por correo electrónico está deshabilitado." });
});

// --- ENDPOINTS DE ALERTAS ---

/**
 * Obtener alertas registradas.
 */
app.get('/api/alerts', async (req, res) => {
  try {
    const alerts = await db.getAlerts();
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: "Error obteniendo las alertas." });
  }
});

/**
 * Eliminar una alerta.
 */
app.delete('/api/alerts/:id', async (req, res) => {
  try {
    await db.clearAlert(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Error eliminando la alerta." });
  }
});

/**
 * Vaciar todas las alertas.
 */
app.delete('/api/alerts', async (req, res) => {
  try {
    await db.clearAllAlerts();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Error vaciando las alertas." });
  }
});

// --- DISPARADORES Y SIMULACIONES ---

/**
 * Comprobar todos los precios inmediatamente (Simula Google Cloud Scheduler + Pub/Sub).
 */
app.post('/api/products/trigger-check', async (req, res) => {
  console.log("⏱️  Iniciando comprobación masiva de precios...");
  try {
    const products = await db.getProducts();
    const settings = await db.getSettings();
    const results = [];

    for (const product of products) {
      // Si el producto no tiene URL, ignorarlo
      if (!product.url) {
        results.push({ id: product.id, status: 'ignored', reason: 'Falta la URL del producto' });
        continue;
      }

      try {
        console.log(`Checking product: ${product.title}`);
        const scraped = await scraper.scrapeProduct(product.url);
        
        if (scraped.currentPrice !== null) {
          const oldPrice = product.currentPrice;
          const newPrice = scraped.currentPrice;
          
          let alertTriggered = false;
          
          const updates = {
            currentPrice: newPrice,
            // Si logramos raspar el precio, desactivamos la necesidad de revisión manual
            needsReview: false,
            errorReason: ''
          };

          // Si el título o la imagen son fallbacks genéricos, los actualizamos con los reales recién raspados
          if (product.title === 'Producto en Seguimiento' || !product.image || product.image.includes('unsplash.com')) {
            updates.title = scraped.title;
            updates.image = scraped.image;
            product.title = scraped.title; // Actualizar en memoria para el registro de alertas si corresponde
            product.image = scraped.image; // Actualizar en memoria para el registro de alertas si corresponde
          }

          // Si el precio cambió, actualizar el historial
          if (oldPrice !== newPrice) {
            const history = product.priceHistory || [];
            history.push({ date: new Date().toISOString(), price: newPrice });
            updates.priceHistory = history;
            
            // ¿Bajó por debajo del precio objetivo y antes estaba por encima?
            // O ¿ya estaba por debajo pero bajó aún más para otra alerta?
            if (newPrice <= product.targetPrice && (oldPrice > product.targetPrice || newPrice < oldPrice)) {
              alertTriggered = true;
              
              // 1. Agregar Alerta en BD
              await db.addAlert({
                productId: product.id,
                productTitle: product.title,
                productImage: product.image,
                portal: product.portal,
                url: product.url,
                oldPrice: oldPrice,
                newPrice: newPrice,
                targetPrice: product.targetPrice
              });

              // 2. Enviar SMS si está configurado en los ajustes
              if (settings.alertPhone) {
                const formattedTitle = product.title.length > 40 ? `${product.title.substring(0, 40)}...` : product.title;
                const smsBody = `🎯 ¡CHOLLO! El producto "${formattedTitle}" ha bajado de ${oldPrice}€ a ${newPrice}€ (tu objetivo era ${product.targetPrice}€). Ver: ${product.url}`;
                await sms.sendSMS(settings.alertPhone, smsBody);
              }
            }
          }

          await db.updateProduct(product.id, updates);
          results.push({ id: product.id, title: product.title, oldPrice, newPrice, alertTriggered });
        } else {
          results.push({ id: product.id, status: 'error', reason: 'No se pudo raspar el precio (Posible CAPTCHA)' });
        }
      } catch (err) {
        results.push({ id: product.id, status: 'error', reason: err.message });
      }
    }

    res.json({ success: true, checkedCount: products.length, results });
  } catch (err) {
    res.status(500).json({ error: "Error ejecutando el chequeo de precios masivo." });
  }
});

/**
 * Simulador de fluctuaciones (Generador de chollos para demostración/pruebas).
 */
app.post('/api/products/simulate-fluctuation', async (req, res) => {
  console.log("🎲 Iniciando simulación de fluctuaciones de precios...");
  try {
    const products = await db.getProducts();
    const settings = await db.getSettings();
    const results = [];

    if (products.length === 0) {
      return res.status(400).json({ error: "No hay productos registrados para simular. Agrega algunos primero." });
    }

    for (const product of products) {
      const oldPrice = product.currentPrice;
      
      // Decidir si sube, baja o se queda igual (-15% a +10%)
      const fluctuationFactor = 0.85 + Math.random() * 0.25; // 0.85 a 1.10
      const newPrice = parseFloat((oldPrice * fluctuationFactor).toFixed(2));
      
      const history = product.priceHistory || [];
      history.push({ date: new Date().toISOString(), price: newPrice });
      
      const updates = {
        currentPrice: newPrice,
        priceHistory: history
      };

      let alertTriggered = false;

      // Dispara alerta si cae por debajo del objetivo y antes estaba por encima, o si es una rebaja mayor bajo el objetivo
      if (newPrice <= product.targetPrice && (oldPrice > product.targetPrice || newPrice < oldPrice)) {
        alertTriggered = true;
        
        await db.addAlert({
          productId: product.id,
          productTitle: product.title,
          productImage: product.image,
          portal: product.portal,
          url: product.url,
          oldPrice: oldPrice,
          newPrice: newPrice,
          targetPrice: product.targetPrice
        });

        // Enviar SMS si está configurado en los ajustes
        if (settings.alertPhone) {
          const formattedTitle = product.title.length > 40 ? `${product.title.substring(0, 40)}...` : product.title;
          const smsBody = `🎯 ¡SIMULACIÓN DE CHOLLO! El producto "${formattedTitle}" ha bajado de ${oldPrice}€ a ${newPrice}€ (Objetivo: ${product.targetPrice}€).`;
          await sms.sendSMS(settings.alertPhone, smsBody);
        }
      }

      await db.updateProduct(product.id, updates);
      results.push({ id: product.id, title: product.title, oldPrice, newPrice, alertTriggered });
    }

    res.json({ success: true, message: "Simulación de precios completada con éxito.", results });
  } catch (err) {
    console.error("Fallo al simular fluctuaciones:", err);
    res.status(500).json({ error: "Fallo interno al simular precios." });
  }
});

// --- SERVICIO DE ARCHIVOS ESTÁTICOS (PRODUCCIÓN) ---

if (process.env.NODE_ENV === 'production') {
  const path = require('path');
  app.use(express.static(path.join(__dirname, '../client/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'));
  });
}

// --- INICIO DEL SERVIDOR ---

app.listen(PORT, () => {
  console.log("\n" + "⚡".repeat(40));
  console.log(`☁️  Servidor Cloud Price Tracker ejecutándose en: http://localhost:${PORT}`);
  console.log(`🗄️  Modo de Base de Datos Activo: [${db.getDbType().toUpperCase()}]`);
  console.log("⚡".repeat(40) + "\n");
});

