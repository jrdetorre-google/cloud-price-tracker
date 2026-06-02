const axios = require('axios');

/**
 * Envía un mensaje de texto SMS utilizando la API REST de Twilio.
 * @param {string} to - El número de teléfono destinatario en formato internacional (ej: +34600123456).
 * @param {string} body - El contenido de texto del SMS.
 * @returns {Promise<boolean>} Retorna true si se envió con éxito, de lo contrario false.
 */
async function sendSMS(to, body) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  // Si no están configuradas las variables de entorno de Twilio, registrar advertencia y omitir
  if (!accountSid || !authToken || !from) {
    console.warn("⚠️ Twilio SMS no está configurado. Se requiere TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y TWILIO_PHONE_NUMBER para enviar SMS.");
    return false;
  }

  if (!to) {
    console.warn("⚠️ No se ha configurado ningún teléfono destinatario para el SMS.");
    return false;
  }

  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    
    // Twilio REST API requiere datos formateados como x-www-form-urlencoded
    const params = new URLSearchParams();
    params.append('To', to);
    params.append('From', from);
    params.append('Body', body);

    const response = await axios.post(url, params, {
      auth: {
        username: accountSid,
        password: authToken
      },
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });

    console.log(`✅ SMS enviado con éxito a ${to}. SID del Mensaje: ${response.data.sid}`);
    return true;
  } catch (err) {
    const errorData = err.response ? JSON.stringify(err.response.data) : err.message;
    console.error(`❌ Error al enviar SMS a través de Twilio: ${errorData}`);
    return false;
  }
}

module.exports = { sendSMS };
