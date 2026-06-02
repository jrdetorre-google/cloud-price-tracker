import React from 'react';

function NotificationPanel({ alerts, onClear, onClearAll, onClose }) {
  
  // Detener propagación para evitar que clics dentro del panel cierren el menú
  const handlePanelClick = (e) => {
    e.stopPropagation();
  };

  const formatTime = (isoString) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Hace un momento';
      if (diffMins < 60) return `Hace ${diffMins} min`;
      if (diffHours < 24) return `Hace ${diffHours} h`;
      return `Hace ${diffDays} d`;
    } catch (e) {
      return '';
    }
  };

  return (
    <div 
      className="glass-panel notification-panel" 
      onClick={handlePanelClick}
      id="notification_popover"
      role="region"
      aria-label="Notificaciones de precios"
    >
      <div className="notif-header">
        <h3 className="notif-title">🔔 Alertas Recientes</h3>
        {alerts.length > 0 && (
          <button 
            id="clear_all_notif_btn"
            className="btn-clear-all" 
            onClick={() => { onClearAll(); onClose(); }}
          >
            Limpiar Todo
          </button>
        )}
      </div>

      <div className="notif-list">
        {alerts.length > 0 ? (
          alerts.map(alert => (
            <div className="notif-item" key={alert.id} id={`notif_item_${alert.id}`}>
              
              {/* Imagen en miniatura */}
              <img 
                src={alert.productImage || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'} 
                alt={alert.productTitle} 
                className="notif-img"
              />

              {/* Detalles */}
              <div className="notif-details">
                <span style={{ 
                  fontSize: '9px', 
                  fontWeight: '800', 
                  color: alert.portal === 'amazon' ? 'var(--color-amazon)' : 'var(--color-wallapop)',
                  textTransform: 'uppercase'
                }}>
                  {alert.portal === 'amazon' ? 'Amazon' : 'Wallapop'}
                </span>
                
                <h4 className="notif-product-title" id={`notif_title_${alert.id}`}>{alert.productTitle}</h4>
                
                <p className="notif-price-desc">
                  ¡Bajó a <strong>{alert.newPrice.toFixed(2)}€</strong>!{' '}
                  <span style={{ textDecoration: 'line-through', opacity: 0.6 }}>({alert.oldPrice.toFixed(2)}€)</span>
                </p>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <span className="notif-time">{formatTime(alert.createdAt)}</span>
                  <a 
                    href={alert.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    style={{ fontSize: '10px', color: 'var(--color-success)', textDecoration: 'none', fontWeight: 'bold' }}
                    id={`notif_link_${alert.id}`}
                  >
                    Ir al Chollo 🛍️
                  </a>
                </div>
              </div>

              {/* Botón Borrar Alerta Individual */}
              <button 
                className="btn-clear-single" 
                id={`notif_delete_${alert.id}`}
                onClick={() => onClear(alert.id)}
                aria-label="Eliminar notificación"
              >
                &times;
              </button>

            </div>
          ))
        ) : (
          <div style={{ padding: '30px 10px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <div style={{ fontSize: '32px', marginBottom: '10px' }} aria-hidden="true">📭</div>
            <p style={{ fontSize: '13px' }}>No hay alertas de bajada de precios por el momento.</p>
            <p style={{ fontSize: '11px', marginTop: '5px', opacity: 0.8 }}>
              Usa el botón <strong>Simular Variaciones</strong> en el panel para simular descuentos instantáneos.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationPanel;
