import React, { useState } from 'react';
import ProductCard from './ProductCard.jsx';

function Dashboard({ 
  products, 
  onDelete, 
  onRefresh, 
  onTriggerCheck, 
  sweeping,
  searchTerm,
  setSearchTerm,
  portalFilter,
  setPortalFilter,
  priceFilter,
  setPriceFilter,
  setProducts,
  fetchAlerts
}) {
  const [simulating, setSimulating] = useState(false);

  // --- COMPRESIÓN DE DATOS / ESTADÍSTICAS ---
  const totalTracked = products.length;
  
  const belowTargetCount = products.filter(p => 
    !p.needsReview && p.currentPrice > 0 && p.currentPrice <= p.targetPrice
  ).length;

  const amazonCount = products.filter(p => p.portal === 'amazon').length;
  const wallapopCount = products.filter(p => p.portal === 'wallapop').length;

  // --- DISPARAR SIMULACIÓN DE FLUCTUACIONES ---
  const handleSimulateFluctuations = async () => {
    if (simulating) return;
    setSimulating(true);
    try {
      const res = await fetch('/api/products/simulate-fluctuation', { method: 'POST' });
      if (res.ok) {
        // Recargar productos y alertas
        await Promise.all([onRefresh(), fetchAlerts()]);
      } else {
        const err = await res.json();
        alert(err.error || "Fallo al simular fluctuaciones.");
      }
    } catch (err) {
      console.error(err);
      alert("Error llamando a la simulación del servidor.");
    } finally {
      setSimulating(false);
    }
  };

  // --- FILTRADO DE LA LISTA DE PRODUCTOS ---
  const filteredProducts = products.filter(product => {
    // 1. Filtro por búsqueda
    const matchesSearch = product.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          product.url.toLowerCase().includes(searchTerm.toLowerCase());
    
    // 2. Filtro por Portal
    const matchesPortal = portalFilter === 'all' || product.portal === portalFilter;
    
    // 3. Filtro por Relación Precio / Objetivo
    const matchesPrice = priceFilter === 'all' || 
                         (priceFilter === 'below-target' && product.currentPrice > 0 && product.currentPrice <= product.targetPrice);

    return matchesSearch && matchesPortal && matchesPrice;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* 1. SECCIÓN DE ESTADÍSTICAS (KPIs) */}
      <section className="kpi-container" aria-label="Estadísticas de seguimiento">
        {/* KPI 1: Total Seguimiento */}
        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrapper" aria-hidden="true">📈</div>
          <div className="kpi-info">
            <span className="kpi-value">{totalTracked}</span>
            <span className="kpi-label">Productos en Seguimiento</span>
          </div>
        </div>

        {/* KPI 2: Chollos Encontrados */}
        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrapper" aria-hidden="true">🎯</div>
          <div className="kpi-info">
            <span className="kpi-value" style={{ color: 'var(--color-success)' }}>{belowTargetCount}</span>
            <span className="kpi-label">Bajo Precio Objetivo</span>
          </div>
        </div>

        {/* KPI 3: Distribución Portales */}
        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrapper" aria-hidden="true">🏪</div>
          <div className="kpi-info">
            <span className="kpi-value">
              <span style={{ color: 'var(--color-amazon)' }}>{amazonCount}</span>
              <span style={{ color: 'var(--text-secondary)', fontSize: '18px', margin: '0 6px' }}>/</span>
              <span style={{ color: 'var(--color-wallapop)' }}>{wallapopCount}</span>
            </span>
            <span className="kpi-label">Amazon / Wallapop</span>
          </div>
        </div>
      </section>

      {/* 2. BARRA DE CONTROLES: FILTROS Y ACCIONES MANUALES */}
      <section className="controls-bar glass-panel" aria-label="Controles de búsqueda y filtros">
        {/* Búsqueda */}
        <div className="search-wrapper">
          <span className="search-icon" aria-hidden="true">🔍</span>
          <input 
            type="text" 
            id="search_box"
            className="search-input" 
            placeholder="Buscar por nombre o enlace..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Filtros */}
        <div className="filters-group">
          <select 
            id="filter_portal"
            className="select-custom" 
            value={portalFilter} 
            onChange={(e) => setPortalFilter(e.target.value)}
            aria-label="Filtrar por portal"
          >
            <option value="all">🏪 Todos los Portales</option>
            <option value="amazon">🍊 Amazon</option>
            <option value="wallapop">🌐 Wallapop</option>
          </select>

          <select 
            id="filter_price"
            className="select-custom" 
            value={priceFilter} 
            onChange={(e) => setPriceFilter(e.target.value)}
            aria-label="Filtrar por precio"
          >
            <option value="all">🏷️ Todos los Precios</option>
            <option value="below-target">🎯 Solo Rebajados (Bajo Meta)</option>
          </select>

          {/* Botón de Comprobación Síncrona */}
          <button 
            id="trigger_check_btn"
            className="btn-nav"
            onClick={onTriggerCheck}
            disabled={sweeping || simulating}
            style={{ borderColor: sweeping ? 'var(--color-success)' : '' }}
          >
            {sweeping ? (
              <>
                <div className="spinner" style={{ marginRight: '6px' }}></div>
                Actualizando...
              </>
            ) : '🔄 Comprobar Precios'}
          </button>

          {/* Botón de Simulación de Variaciones (Para Demostración) */}
          <button 
            id="simulate_btn"
            className="btn-nav"
            onClick={handleSimulateFluctuations}
            disabled={sweeping || simulating}
            style={{ 
              borderColor: simulating ? 'var(--color-accent)' : '',
              background: 'rgba(147, 51, 234, 0.05)'
            }}
            title="Fluctúa los precios artificialmente entre -15% y +10% para forzar chollos y probar las alertas de email"
          >
            {simulating ? (
              <>
                <div className="spinner" style={{ marginRight: '6px' }}></div>
                Simulando...
              </>
            ) : '🎲 Simular Variaciones'}
          </button>
        </div>
      </section>

      {/* 3. REJILLA DE TARJETAS DE PRODUCTO */}
      <section className="products-grid" aria-label="Listado de productos rastreados">
        {filteredProducts.length > 0 ? (
          filteredProducts.map(product => (
            <ProductCard 
              key={product.id} 
              product={product} 
              onDelete={onDelete}
              onUpdate={async (updates) => {
                const res = await fetch(`/api/products/${product.id}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(updates)
                });
                if (res.ok) {
                  onRefresh();
                }
              }}
            />
          ))
        ) : (
          <div className="empty-state glass-panel">
            <span className="empty-icon" role="img" aria-label="Icono de no encontrado">📦</span>
            <h2 className="empty-title">Sin Productos Registrados</h2>
            <p className="empty-desc">
              {searchTerm || portalFilter !== 'all' || priceFilter !== 'all'
                ? "Ningún producto guardado coincide con tus filtros de búsqueda actuales. Intenta limpiarlos."
                : "No hay productos en tu lista de seguimiento actualmente. ¡Pega un enlace de Amazon o Wallapop arriba para empezar!"}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default Dashboard;
