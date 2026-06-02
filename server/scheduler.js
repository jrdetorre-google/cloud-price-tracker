const { CloudSchedulerClient } = require('@google-cloud/scheduler');

// Inicializar el cliente. El SDK detecta automáticamente las credenciales predeterminadas de la aplicación (ADC)
// en Google Cloud Run.
let client;
try {
  client = new CloudSchedulerClient();
} catch (err) {
  console.warn("⚠️ No se pudo inicializar CloudSchedulerClient (comportamiento normal en local sin credenciales de GCP):", err.message);
}

/**
 * Convierte un intervalo en minutos a un formato de expresión cron compatible con Cloud Scheduler.
 * @param {number|string} minutes - Cantidad de minutos.
 * @returns {string} Expresión Cron.
 */
function convertMinutesToCron(minutes) {
  const m = parseInt(minutes, 10);
  if (isNaN(m) || m <= 0) {
    return '0 * * * *'; // Por defecto: Cada hora
  }

  if (m < 60) {
    return `*/${m} * * * *`;
  } else {
    if (m % 60 === 0) {
      const hours = m / 60;
      return `0 */${hours} * * *`;
    } else {
      // Caso genérico que no sea múltiplo exacto de hora (ej: 90 minutos)
      return `*/${m} * * * *`;
    }
  }
}

/**
 * Actualiza el horario del Job en Google Cloud Scheduler de forma dinámica.
 * @param {number|string} minutes - La nueva frecuencia en minutos.
 * @returns {Promise<boolean>} Retorna true si se actualizó, false en caso contrario.
 */
async function updateCloudSchedulerSchedule(minutes) {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT_ID || 'jrdetorre-genai-demo';
  const region = process.env.CLOUD_RUN_REGION || process.env.GCP_REGION || 'europe-west3';
  const jobName = 'price-tracker-hourly-check';

  if (!client) {
    console.warn("⚠️ Cliente de Cloud Scheduler no inicializado. Se omitió la sincronización del cron.");
    return false;
  }

  const cronExpression = convertMinutesToCron(minutes);
  const formattedName = `projects/${projectId}/locations/${region}/jobs/${jobName}`;

  try {
    console.log(`☁️ Intentando actualizar Cloud Scheduler [${jobName}] con la frecuencia: "${cronExpression}"...`);
    
    const job = {
      name: formattedName,
      schedule: cronExpression,
    };

    // Actualizamos únicamente el campo 'schedule' usando el updateMask
    await client.updateJob({
      job,
      updateMask: {
        paths: ['schedule']
      }
    });

    console.log(`✅ Sincronizado con éxito en Cloud Scheduler. Nuevo cron: "${cronExpression}"`);
    return true;
  } catch (err) {
    console.error(`⚠️ Error al actualizar Cloud Scheduler. Asegúrate de que la Cuenta de Servicio de Cloud Run tenga asignado el rol de "Administrador de Cloud Scheduler" (roles/cloudscheduler.admin). Error detallado: ${err.message}`);
    return false;
  }
}

module.exports = {
  updateCloudSchedulerSchedule,
  convertMinutesToCron
};
