import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import AddProductModal from './components/AddProductModal.jsx';
import NotificationPanel from './components/NotificationPanel.jsx';

function App() {
  // Estados Globales
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({ alertEmail: '' });
  const [alerts, setAlerts] = useState([]);
  
  // Estados de UI
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'settings'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  
  // Estados de Filtros e Historial
  const [searchTerm, setSearchTerm] = useState('');
  const [portalFilter, setPortalFilter] = useState('all'); // 'all' | 'amazon' | 'wallapop'
  const [priceFilter, setPriceFilter] = useState('all'); // 'all' | 'below-target'
  
  // Estados de Carga
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [bellShake, setBellShake] = useState(false);

  // --- PETICIONES API ---

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error("Error cargando productos:", err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (err) {
      console.error("Error cargando configuración:", err);
    }
  };

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/alerts');
      if (res.ok) {
        const data = await res.json();
        
        // Detectar si hay nuevas alertas para hacer temblar la campana
        if (data.length > alerts.length && alerts.length > 0) {
          setBellShake(true);
          setTimeout(() => setBellShake(false), 1000);
        }
        
        setAlerts(data);
      }
    } catch (err) {
      console.error("Error cargando alertas:", err);
    }
  };

  // Carga inicial
  useEffect(() => {
    const initLoad = async () => {
      setLoading(true);
      await Promise.all([fetchProducts(), fetchSettings(), fetchAlerts()]);
      setLoading(false);
    };
    initLoad();
  }, []);

  // Polling automático sutil cada 30 segundos en segundo plano
  useEffect(() => {
    const interval = setInterval(() => {
      fetchProducts();
      fetchAlerts();
    }, 30000);
    return () => clearInterval(interval);
  }, [alerts.length]);

  // --- MANEJADORES DE ACCIONES ---

  // Disparar chequeo masivo manual (Simula Cloud Scheduler)
  const handleTriggerCheck = async () => {
    if (sweeping) return;
    setSweeping(true);
    try {
      const res = await fetch('/api/products/trigger-check', { method: 'POST' });
      if (res.ok) {
        await Promise.all([fetchProducts(), fetchAlerts()]);
      }
    } catch (err) {
      console.error("Fallo al ejecutar comprobación de precios:", err);
    } finally {
      setSweeping(false);
    }
  };

  // Eliminar un producto de seguimiento
  const handleDeleteProduct = async (id) => {
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setProducts(products.filter(p => p.id !== id));
        fetchAlerts(); // Las alertas de ese producto se eliminan en cascada
      }
    } catch (err) {
      console.error("Fallo al eliminar producto:", err);
    }
  };

  // Guardar configuración de correo
  const handleSaveSettings = async (newSettings) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings)
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        return true;
      }
    } catch (err) {
      console.error("Fallo al guardar configuración:", err);
    }
    return false;
  };

  // Limpiar una alerta individual
  const handleClearAlert = async (id) => {
    try {
      const res = await fetch(`/api/alerts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAlerts(alerts.filter(a => a.id !== id));
      }
    } catch (err) {
      console.error("Fallo al eliminar la alerta:", err);
    }
  };

  // Limpiar todas las alertas de golpe
  const handleClearAllAlerts = async () => {
    try {
      const res = await fetch('/api/alerts', { method: 'DELETE' });
      if (res.ok) {
        setAlerts([]);
      }
    } catch (err) {
      console.error("Fallo al vaciar alertas:", err);
    }
  };

  return (
    <div className="app-container">
      {/* HEADER DE LA APLICACIÓN */}
      <header className="header-main glass-panel" id="main_header">
        <div className="brand-section">
          <span className="brand-logo" role="img" aria-label="Cloud Price Tracker logo">☁️</span>
          <div>
            <h1 className="brand-title">Cloud Price Tracker</h1>
            <span className="brand-tag">GCP Powered & Glassmorphic</span>
          </div>
        </div>

        {/* NAVEGACIÓN PRINCIPAL */}
        <nav className="nav-actions">
          <button 
            id="nav_dashboard"
            className={`btn-nav ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveTab('dashboard'); setIsNotifOpen(false); }}
          >
            📊 Panel
          </button>
          <button 
            id="nav_settings"
            className={`btn-nav ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => { setActiveTab('settings'); setIsNotifOpen(false); }}
          >
            ⚙️ Ajustes
          </button>
          
          {/* BOTÓN ALERTA CAMPANA */}
          <div style={{ position: 'relative' }}>
            <button 
              id="bell_btn"
              className="btn-nav bell-button"
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              title="Notificaciones de Bajada"
            >
              <span className={`bell-icon ${bellShake ? 'shake' : ''}`}>🔔</span>
              {alerts.length > 0 && <span className="bell-badge">{alerts.length}</span>}
            </button>

            {/* Panel flotante de alertas */}
            {isNotifOpen && (
              <NotificationPanel 
                alerts={alerts} 
                onClear={handleClearAlert} 
                onClearAll={handleClearAllAlerts}
                onClose={() => setIsNotifOpen(false)}
              />
            )}
          </div>

          {/* BOTÓN AÑADIR PRODUCTO */}
          <button 
            id="add_product_btn"
            className="btn-primary"
            onClick={() => { setIsAddModalOpen(true); setIsNotifOpen(false); }}
          >
            ➕ Añadir Enlace
          </button>
        </nav>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '30px' }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', gap: '15px' }}>
            <div className="spinner spinner-large"></div>
            <p style={{ color: 'var(--text-secondary)' }}>Sincronizando con base de datos...</p>
          </div>
        ) : activeTab === 'dashboard' ? (
          <Dashboard 
            products={products}
            onDelete={handleDeleteProduct}
            onRefresh={fetchProducts}
            onTriggerCheck={handleTriggerCheck}
            sweeping={sweeping}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            portalFilter={portalFilter}
            setPortalFilter={setPortalFilter}
            priceFilter={priceFilter}
            setPriceFilter={setPriceFilter}
            setProducts={setProducts}
            fetchAlerts={fetchAlerts}
          />
        ) : (
          <SettingsPanel settings={settings} onSave={handleSaveSettings} />
        )}
      </main>

      {/* MODAL DE AGREGAR ENLACE */}
      {isAddModalOpen && (
        <AddProductModal 
          onClose={() => setIsAddModalOpen(false)}
          onAdded={async () => {
            await fetchProducts();
            setIsAddModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
