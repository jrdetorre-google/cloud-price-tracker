const fs = require('fs');
const path = require('path');

// Intentamos requerir Firestore. Si no está disponible o no se desea usar, usaremos el fallback local.
let Firestore;
try {
  if (process.env.USE_REAL_FIRESTORE === 'true') {
    Firestore = require('@google-cloud/firestore').Firestore;
  }
} catch (e) {
  console.warn("No se pudo cargar el SDK de Google Cloud Firestore. Usando base de datos local db.json.");
}

const LOCAL_DB_PATH = path.join(__dirname, '../db.json');

// Estado de conexión a base de datos
let dbType = 'local';
let firestoreDb = null;

// Estructura por defecto para la base de datos local
const DEFAULT_DB = {
  products: [],
  settings: {
    alertEmail: '',
    alertPhone: '',
    trackingIntervalMinutes: 60
  },
  alerts: []
};

// Inicialización de base de datos
function initDb() {
  if (process.env.USE_REAL_FIRESTORE === 'true' && Firestore) {
    try {
      firestoreDb = new Firestore({
        projectId: process.env.GOOGLE_CLOUD_PROJECT,
        keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
      });
      dbType = 'firestore';
      console.log("🚀 Conectado con éxito a Google Cloud Firestore.");
      return;
    } catch (err) {
      console.error("⚠️ Fallo al conectar a Firestore, usando fallback local db.json. Error:", err.message);
    }
  }

  // Fallback Local
  dbType = 'local';
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
    console.log("📦 Creada base de datos local db.json por defecto.");
  } else {
    console.log("📦 Base de datos local db.json cargada.");
  }
}

// Inicializar de inmediato al importar
initDb();

// --- FUNCIONES HELPER PARA BASE DE DATOS LOCAL ---
function readLocalDb() {
  try {
    const data = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error leyendo db.json. Creando base por defecto.", err);
    return DEFAULT_DB;
  }
}

function writeLocalDb(data) {
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error("Error escribiendo db.json", err);
  }
}

// --- INTERFAZ CRUD UNIFICADA ---
const db = {
  getDbType: () => dbType,

  // --- PRODUCTOS ---
  async getProducts() {
    if (dbType === 'firestore') {
      const snapshot = await firestoreDb.collection('products').get();
      const products = [];
      snapshot.forEach(doc => {
        products.push({ id: doc.id, ...doc.data() });
      });
      return products;
    } else {
      const data = readLocalDb();
      return data.products;
    }
  },

  async getProduct(id) {
    if (dbType === 'firestore') {
      const doc = await firestoreDb.collection('products').doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } else {
      const data = readLocalDb();
      return data.products.find(p => p.id === id) || null;
    }
  },

  async addProduct(product) {
    const newProduct = {
      ...product,
      id: product.id || Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      priceHistory: product.priceHistory || [
        { date: new Date().toISOString(), price: product.currentPrice }
      ]
    };

    if (dbType === 'firestore') {
      const { id, ...data } = newProduct;
      await firestoreDb.collection('products').doc(id).set(data);
      return newProduct;
    } else {
      const dbData = readLocalDb();
      dbData.products.push(newProduct);
      writeLocalDb(dbData);
      return newProduct;
    }
  },

  async updateProduct(id, updates) {
    if (dbType === 'firestore') {
      await firestoreDb.collection('products').doc(id).update(updates);
      const doc = await firestoreDb.collection('products').doc(id).get();
      return { id: doc.id, ...doc.data() };
    } else {
      const dbData = readLocalDb();
      const idx = dbData.products.findIndex(p => p.id === id);
      if (idx !== -1) {
        dbData.products[idx] = { ...dbData.products[idx], ...updates };
        writeLocalDb(dbData);
        return dbData.products[idx];
      }
      return null;
    }
  },

  async deleteProduct(id) {
    if (dbType === 'firestore') {
      await firestoreDb.collection('products').doc(id).delete();
      // Eliminar alertas relacionadas
      const alertsRef = firestoreDb.collection('alerts');
      const q = alertsRef.where('productId', '==', id);
      const snapshot = await q.get();
      const batch = firestoreDb.batch();
      snapshot.forEach(doc => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      return true;
    } else {
      const dbData = readLocalDb();
      dbData.products = dbData.products.filter(p => p.id !== id);
      dbData.alerts = dbData.alerts.filter(a => a.productId !== id);
      writeLocalDb(dbData);
      return true;
    }
  },

  // --- CONFIGURACIÓN (SETTINGS) ---
  async getSettings() {
    if (dbType === 'firestore') {
      const doc = await firestoreDb.collection('settings').doc('global').get();
      if (doc.exists) {
        return doc.data();
      } else {
        // Inicializar settings globales en Firestore
        const defaultSettings = DEFAULT_DB.settings;
        await firestoreDb.collection('settings').doc('global').set(defaultSettings);
        return defaultSettings;
      }
    } else {
      const data = readLocalDb();
      return data.settings || DEFAULT_DB.settings;
    }
  },

  async updateSettings(settings) {
    if (dbType === 'firestore') {
      await firestoreDb.collection('settings').doc('global').set(settings, { merge: true });
      const doc = await firestoreDb.collection('settings').doc('global').get();
      return doc.data();
    } else {
      const dbData = readLocalDb();
      dbData.settings = { ...dbData.settings, ...settings };
      writeLocalDb(dbData);
      return dbData.settings;
    }
  },

  // --- ALERTAS (NOTIFICACIONES) ---
  async getAlerts() {
    if (dbType === 'firestore') {
      const snapshot = await firestoreDb.collection('alerts').orderBy('createdAt', 'desc').get();
      const alerts = [];
      snapshot.forEach(doc => {
        alerts.push({ id: doc.id, ...doc.data() });
      });
      return alerts;
    } else {
      const data = readLocalDb();
      // Ordenar por fecha decreciente
      return [...data.alerts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
  },

  async addAlert(alert) {
    const newAlert = {
      ...alert,
      id: alert.id || Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      resolved: false
    };

    if (dbType === 'firestore') {
      const { id, ...data } = newAlert;
      await firestoreDb.collection('alerts').doc(id).set(data);
      return newAlert;
    } else {
      const dbData = readLocalDb();
      dbData.alerts.unshift(newAlert);
      writeLocalDb(dbData);
      return newAlert;
    }
  },

  async clearAlert(id) {
    if (dbType === 'firestore') {
      await firestoreDb.collection('alerts').doc(id).delete();
      return true;
    } else {
      const dbData = readLocalDb();
      dbData.alerts = dbData.alerts.filter(a => a.id !== id);
      writeLocalDb(dbData);
      return true;
    }
  },

  async clearAllAlerts() {
    if (dbType === 'firestore') {
      const snapshot = await firestoreDb.collection('alerts').get();
      const batch = firestoreDb.batch();
      snapshot.forEach(doc => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      return true;
    } else {
      const dbData = readLocalDb();
      dbData.alerts = [];
      writeLocalDb(dbData);
      return true;
    }
  }
};

module.exports = db;
