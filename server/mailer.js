const nodemailer = require('nodemailer');

// Intentamos crear el transportador basándonos en variables de entorno.
function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port == 465, // true para puerto 465, false para otros puertos
      auth: {
        user,
        pass
      }
    });
  }
  
  return null;
}

/**
 * Devuelve una plantilla de correo electrónico HTML premium y adaptada al portal.
 */
function getHtmlTemplate(product, oldPrice, newPrice, isTest = false) {
  const isAmazon = product.portal === 'amazon';
  const brandColor = isAmazon ? '#ff9900' : '#13c1ac';
  const portalName = isAmazon ? 'Amazon' : 'Wallapop';
  
  let headerTitle = isTest ? '🎉 Conexión Exitosa' : '📉 ¡Bajada de Precio Detectada!';
  let headerSub = isTest 
    ? 'Esta es una prueba de configuración de tu servidor de correo.'
    : `Un artículo de tu lista en ${portalName} ha alcanzado o bajado de tu precio objetivo.`;

  let contentBody = '';
  
  if (isTest) {
    contentBody = `
      <div style="background-color: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); padding: 25px; border-radius: 12px; margin-bottom: 20px;">
        <h3 style="color: #ffffff; margin-top: 0; font-size: 18px;">¡Todo listo para funcionar!</h3>
        <p style="color: #b0b0d0; line-height: 1.6; font-size: 14px; margin-bottom: 0;">
          Tu aplicación **Cloud Price Tracker** está correctamente vinculada a esta dirección de correo electrónico. 
          A partir de ahora, cuando un artículo baje de precio, recibirás alertas estructuradas como esta directamente en tu bandeja de entrada.
        </p>
      </div>
    `;
  } else {
    // Alerta de bajada real
    const priceDiff = (oldPrice - newPrice).toFixed(2);
    const discountPercent = (((oldPrice - newPrice) / oldPrice) * 100).toFixed(0);
    
    contentBody = `
      <div style="background-color: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 20px; margin-bottom: 25px; display: table; width: 100%; box-sizing: border-box;">
        <!-- Fila de Producto -->
        <div style="display: table-row;">
          <!-- Imagen -->
          <div style="display: table-cell; width: 100px; vertical-align: middle; padding-right: 20px;">
            <img src="${product.image}" alt="${product.title}" style="width: 100px; height: 100px; object-fit: contain; border-radius: 12px; background-color: white; border: 1px solid rgba(255,255,255,0.1);" />
          </div>
          <!-- Detalles -->
          <div style="display: table-cell; vertical-align: middle;">
            <span style="background-color: ${brandColor}22; color: ${brandColor}; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.5px; border: 1px solid ${brandColor}44;">
              ${portalName}
            </span>
            <h2 style="color: #ffffff; font-size: 16px; margin: 10px 0 5px 0; font-family: 'Inter', system-ui, sans-serif; line-height: 1.4;">
              ${product.title}
            </h2>
            <div style="margin-top: 12px;">
              <span style="color: #8f8fad; font-size: 12px; text-decoration: line-through; margin-right: 12px;">Antes: ${oldPrice.toFixed(2)}€</span>
              <span style="color: #39e58c; font-size: 20px; font-weight: bold; margin-right: 12px;">Ahora: ${newPrice.toFixed(2)}€</span>
              <span style="background-color: #39e58c22; color: #39e58c; font-size: 11px; font-weight: bold; padding: 2px 8px; border-radius: 4px;">-${discountPercent}%</span>
            </div>
            <div style="margin-top: 5px; color: #8f8fad; font-size: 12px;">
              Precio Objetivo: <strong style="color: #ffffff;">${product.targetPrice.toFixed(2)}€</strong> (Ahorraste ${priceDiff}€)
            </div>
          </div>
        </div>
      </div>
      
      <div style="text-align: center; margin-bottom: 25px;">
        <a href="${product.url}" target="_blank" style="background: linear-gradient(135deg, ${brandColor}, ${brandColor}dd); color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 30px; border-radius: 10px; font-size: 14px; display: inline-block; box-shadow: 0 4px 15px ${brandColor}44; transition: all 0.3s ease;">
          🛒 Ver Chollo en ${portalName}
        </a>
      </div>
    `;
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Cloud Price Tracker Alert</title>
      <style>
        body { margin: 0; padding: 0; background-color: #0d0b1e; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      </style>
    </head>
    <body style="background-color: #0d0b1e; margin: 0; padding: 20px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #0d0b1e; font-family: 'Segoe UI', Arial, sans-serif;">
        <tr>
          <td align="center">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background: linear-gradient(145deg, #161233, #110e26); border: 1px solid rgba(255,255,255,0.06); border-radius: 20px; overflow: hidden; margin-top: 20px; box-shadow: 0 20px 40px rgba(0,0,0,0.5);">
              
              <!-- Encabezado con Gradiente Teñido -->
              <tr>
                <td style="padding: 35px 40px 25px 40px; background: linear-gradient(180deg, ${brandColor}22 0%, rgba(13,11,30,0) 100%); text-align: center;">
                  <span style="font-size: 24px; margin-right: 5px;">☁️</span>
                  <span style="color: #ffffff; font-weight: 800; font-size: 20px; letter-spacing: 1px; text-transform: uppercase;">
                    Cloud Price Tracker
                  </span>
                  <h1 style="color: #ffffff; font-size: 24px; font-weight: 800; margin: 15px 0 10px 0; font-family: 'Inter', system-ui, sans-serif;">
                    ${headerTitle}
                  </h1>
                  <p style="color: #8f8fad; font-size: 13px; line-height: 1.5; margin: 0; max-width: 420px; display: inline-block;">
                    ${headerSub}
                  </p>
                </td>
              </tr>
              
              <!-- Cuerpo del Mensaje -->
              <tr>
                <td style="padding: 0 40px 30px 40px;">
                  ${contentBody}
                </td>
              </tr>
              
              <!-- Pie de página -->
              <tr>
                <td style="padding: 20px 40px; background-color: rgba(0,0,0,0.2); border-top: 1px solid rgba(255,255,255,0.04); text-align: center;">
                  <p style="color: #5d5d7a; font-size: 11px; margin: 0; line-height: 1.5;">
                    Este es un servicio automatizado de rastreo de precios creado para ti.<br>
                    Desplegado en Google Cloud Run & Firestore.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

/**
 * Logea de forma visual el email mockeado en la terminal del backend.
 */
function logMockEmail(toEmail, subject, product, oldPrice, newPrice, isTest) {
  const isAmazon = product?.portal === 'amazon';
  const brandIcon = isAmazon ? '🍊' : '🌐';
  const portalName = isAmazon ? 'Amazon' : 'Wallapop';
  
  console.log("\n" + "=".repeat(70));
  console.log(`✉️  MOCK EMAIL ENVIADO (Modo de Simulación - No SMTP Configurado)`);
  console.log(`📧  Para: ${toEmail}`);
  console.log(`🏷️  Asunto: ${subject}`);
  console.log("-".repeat(70));
  
  if (isTest) {
    console.log("   🎉 ¡CONEXIÓN DE PRUEBA EXITOSA!");
    console.log("   Tu dirección de correo ha sido configurada correctamente en el tracker.");
  } else {
    console.log(`   🚨 ALERTA DE CHOLLO EN: ${portalName.toUpperCase()} ${brandIcon}`);
    console.log(`   📦 Artículo: ${product.title}`);
    console.log(`   📈 Precio Original: ${oldPrice.toFixed(2)}€`);
    console.log(`   📉 Nuevo Precio:   ${newPrice.toFixed(2)}€  (¡Rebaja del ${(((oldPrice - newPrice) / oldPrice) * 100).toFixed(0)}%!)`);
    console.log(`   🎯 Precio Objetivo: ${product.targetPrice.toFixed(2)}€`);
    console.log(`   🔗 Enlace:          ${product.url}`);
  }
  console.log("=".repeat(70) + "\n");
}

const mailer = {
  /**
   * Envía un email de alerta real o simulado si baja el precio.
   */
  async sendPriceDropEmail(toEmail, product, oldPrice, newPrice) {
    if (!toEmail) {
      console.warn("⚠️ No hay dirección de correo electrónico guardada en los ajustes. Saltando alerta por email.");
      return false;
    }

    const isAmazon = product.portal === 'amazon';
    const portalName = isAmazon ? 'Amazon' : 'Wallapop';
    const subject = `📉 ¡Bajó el precio! ${product.title.slice(0, 30)}... en ${portalName}`;
    const htmlContent = getHtmlTemplate(product, oldPrice, newPrice, false);

    const transporter = createTransporter();
    
    if (transporter) {
      try {
        await transporter.sendMail({
          from: `"Cloud Price Tracker" <${process.env.SMTP_USER}>`,
          to: toEmail,
          subject: subject,
          html: htmlContent
        });
        console.log(`📧 Alerta de precio enviada con éxito por SMTP real a ${toEmail}.`);
        return true;
      } catch (err) {
        console.error(`❌ Error enviando email por SMTP real a ${toEmail}:`, err.message);
        console.log(`🔄 Cayendo en modo Simulación de correo...`);
        logMockEmail(toEmail, subject, product, oldPrice, newPrice, false);
        return true;
      }
    } else {
      // Modo Mock
      logMockEmail(toEmail, subject, product, oldPrice, newPrice, false);
      return true;
    }
  },

  /**
   * Envía un email de prueba para validar la configuración.
   */
  async sendTestEmail(toEmail) {
    if (!toEmail) {
      throw new Error("No se ha proporcionado una dirección de correo válida.");
    }

    const subject = "☁️ Cloud Price Tracker: Conexión de Prueba";
    const dummyProduct = {
      title: "Artículo de Prueba",
      portal: "amazon",
      image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop",
      url: "https://amazon.es"
    };
    
    const htmlContent = getHtmlTemplate(dummyProduct, 100.0, 80.0, true);
    const transporter = createTransporter();

    if (transporter) {
      try {
        await transporter.sendMail({
          from: `"Cloud Price Tracker" <${process.env.SMTP_USER}>`,
          to: toEmail,
          subject: subject,
          html: htmlContent
        });
        console.log(`📧 Email de prueba enviado por SMTP real a ${toEmail}.`);
        return { success: true, mode: 'real' };
      } catch (err) {
        console.error(`❌ Error enviando email de prueba real a ${toEmail}:`, err.message);
        console.log(`🔄 Cayendo en modo Simulación de correo para la prueba...`);
        logMockEmail(toEmail, subject, dummyProduct, 0, 0, true);
        return { success: true, mode: 'simulated', error: err.message };
      }
    } else {
      logMockEmail(toEmail, subject, dummyProduct, 0, 0, true);
      return { success: true, mode: 'simulated' };
    }
  }
};

module.exports = mailer;
