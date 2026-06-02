# ☁️ Guía de Despliegue en Google Cloud Platform (GCP)

Esta guía detalla el proceso paso a paso para desplegar **Cloud Price Tracker** en la infraestructura de Google Cloud, aprovechando servicios serverless escalables, de bajo costo y de alta seguridad.

---

## 🏛️ Arquitectura en GCP

La aplicación ha sido diseñada nativamente para encajar de manera perfecta en el ecosistema GCP:

```mermaid
graph TD
    User([Usuario]) -->|HTTPS| CloudRun[Google Cloud Run]
    CloudRun -->|Lectura/Escritura| Firestore[Google Cloud Firestore]
    CloudRun -->|Secretos de Conexión| SecretManager[Cloud Secret Manager]
    CloudScheduler[Google Cloud Scheduler] -->|POST /api/products/trigger-check| CloudRun
    CloudRun -->|Logs e Historial| CloudLogging[Google Cloud Logging]
```

1. **Google Cloud Run (Serverless Compute)**: Hospeda la aplicación unificada (Express API + React SPA) empaquetada en un contenedor Docker. Escala automáticamente a cero cuando no se usa para ahorrar costos.
2. **Google Cloud Firestore (Serverless NoSQL Database)**: Almacena los productos, el historial de precios, los ajustes del usuario y la lista de alertas.
3. **Google Cloud Scheduler (Serverless Cron)**: Invoca de manera periódica (ej: cada hora) el endpoint de rastreo masivo `/api/products/trigger-check`.
4. **Google Cloud Secret Manager (Seguridad)**: Almacena de forma segura las credenciales de correo o variables críticas de entorno.

---

## 🚀 Paso 1: Requisitos Previos

1. Tener una cuenta activa en [Google Cloud Platform](https://console.cloud.google.com/).
2. Tener instalado y configurado el SDK de Google Cloud (`gcloud` CLI) en tu máquina local.
3. Haber habilitado la facturación en tu proyecto de GCP.

---

## 📦 Paso 2: Habilitar las APIs Necesarias

Ejecuta el siguiente comando en tu terminal para habilitar los servicios que utilizaremos:

```bash
gcloud services enable \
    run.googleapis.com \
    firestore.googleapis.com \
    scheduler.googleapis.com \
    secretmanager.googleapis.com \
    artifactregistry.googleapis.com \
    cloudbuild.googleapis.com
```

---

## 🗄️ Paso 3: Configurar Google Cloud Firestore

1. Dirígete a la consola de GCP y busca **Firestore**.
2. Haz clic en **Crear base de datos** (o selecciona el modo nativo si ya se está configurando).
3. Selecciona **Modo Nativo (Native Mode)** (Recomendado para aplicaciones móviles y web en tiempo real).
4. Elige una ubicación geográfica cercana a tus usuarios (ej: `europe-west3` para Madrid/Europa, o `us-central1` para América).
5. Deja el ID de la base de datos como `(default)` o nómbrala a tu elección (si usas un ID personalizado, deberás configurarlo en la variable de entorno `FIRESTORE_DB_ID`).

---

## 🔒 Paso 4: Configurar Variables y Secretos (Opcional)

Si vas a usar un servidor de correo SMTP real para el envío de alertas (en lugar del logger de consola local), crea un secreto en **Secret Manager** o define las variables de entorno correspondientes:

* `SMTP_HOST`: Dirección del servidor SMTP (ej. `smtp.sendgrid.net`).
* `SMTP_PORT`: Puerto (generalmente `587` o `465`).
* `SMTP_USER`: Usuario del servidor de correo.
* `SMTP_PASS`: Contraseña o API Key de tu proveedor de emails.
* `SMTP_FROM`: Dirección remitente autorizada (ej. `alertas@tudominio.com`).

---

## 🐳 Paso 5: Compilar y Desplegar en Cloud Run

Utilizaremos **Google Cloud Build** para compilar la imagen Docker en la nube y subirla a **Artifact Registry**, para finalmente desplegarla en **Cloud Run** con un único comando:

```bash
# Define tus variables
PROJECT_ID=$(gcloud config get-value project)
SERVICE_NAME="cloud-price-tracker"
REGION="europe-west3" # Elige tu región preferida

# Compilar y desplegar de manera unificada
gcloud run deploy $SERVICE_NAME \
    --source . \
    --region $REGION \
    --platform managed \
    --allow-unauthenticated \
    --set-env-vars="NODE_ENV=production,GCP_PROJECT_ID=$PROJECT_ID"
```

> [!NOTE]
> Cloud Run autodetectará el `Dockerfile` en la raíz de tu proyecto, compilará la SPA de React en la etapa de compilación y levantará el servidor Node en el puerto `3001` expuesto.

Al finalizar el despliegue, la terminal te devolverá una **URL pública de HTTPS** (ej. `https://cloud-price-tracker-xxxxxx.a.run.app`). ¡Tu aplicación ya estará en línea!

---

## ⏱️ Paso 6: Programar el Rastreo Automático de Precios

Para que la aplicación revise los precios de manera automática cada hora (o el intervalo de tu preferencia) sin intervención manual, utilizaremos **Cloud Scheduler**:

1. Crea una cuenta de servicio dedicada para que Scheduler se autentique de forma segura frente a tu Cloud Run:
   ```bash
   gcloud iam service-accounts create price-tracker-scheduler-sa \
       --display-name="Price Tracker Scheduler Service Account"
   ```

2. Otorga permisos de invocación a la cuenta de servicio sobre tu Cloud Run:
   ```bash
   gcloud run services add-iam-policy-binding $SERVICE_NAME \
       --member="serviceAccount:price-tracker-scheduler-sa@$PROJECT_ID.iam.gserviceaccount.com" \
       --role="roles/run.invoker" \
       --region=$REGION
   ```

3. Crea el trabajo programado en **Cloud Scheduler** para invocar el disparador cada hora:
   ```bash
   gcloud scheduler jobs create http price-tracker-hourly-check \
       --schedule="0 * * * *" \
       --uri="https://cloud-price-tracker-xxxxxx.a.run.app/api/products/trigger-check" \
       --http-method=POST \
       --oidc-service-account-email="price-tracker-scheduler-sa@$PROJECT_ID.iam.gserviceaccount.com" \
       --time-zone="Europe/Madrid"
   ```

*(Asegúrate de reemplazar `https://cloud-price-tracker-xxxxxx.a.run.app` por la URL real asignada a tu servicio de Cloud Run).*

---

## 🛠️ Desarrollo Local e Integración Firestore

Si deseas probar la base de datos de **Firestore en la nube** de GCP de manera local antes de desplegar en producción:

1. Genera una clave de cuenta de servicio de GCP en formato JSON desde la sección **IAM y administración > Cuentas de servicio**.
2. Guarda el archivo de manera segura en tu máquina.
3. Añade la ruta del archivo en el archivo `.env` en la raíz de la aplicación:
   ```env
   GOOGLE_APPLICATION_CREDENTIALS="/ruta/a/tu/archivo-credenciales.json"
   GCP_PROJECT_ID="nombre-de-tu-proyecto-gcp"
   ```
4. Al arrancar la aplicación (`npm run dev`), la consola mostrará:
   `Modo de Base de Datos Activo: [FIRESTORE]`
   Esto indica que está guardando y sincronizando con los servidores en tiempo real de Google Cloud.
