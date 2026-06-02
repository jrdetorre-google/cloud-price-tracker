import React, { useState } from 'react';

function ProductCard({ product, onDelete, onUpdate }) {
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [newTargetInput, setNewTargetInput] = useState(product.targetPrice);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const isAmazon = product.portal === 'amazon';
  const isBelowTarget = product.currentPrice > 0 && product.currentPrice <= product.targetPrice;

  // --- 1. CÁLCULO DE PROGRESO DE PRECIO ---
  let progressPercent = 0;
  if (isBelowTarget) {
    progressPercent = 100;
  } else if (product.initialPrice > product.targetPrice) {
    // Calcula qué porcentaje de la rebaja objetivo ya se ha conseguido
    const totalRequiredReduction = product.initialPrice - product.targetPrice;
    const currentReduction = product.initialPrice - product.currentPrice;
    progressPercent = Math.min(100, Math.max(0, (currentReduction / totalRequiredReduction) * 100));
  }

  // --- 2. GENERACIÓN DEL GRÁFICO DE HISTORIAL SVG (SPARKLINE) ---
  const generateSparklineData = () => {
    const history = product.priceHistory || [];
    if (history.length < 2) {
      // Retornar valores planos por defecto si solo hay un punto
      return {
        path: "M 0,20 L 100,20",
        fill: "M 0,20 L 100,20 L 100,40 L 0,40 Z",
        points: []
      };
    }

    const prices = history.map(h => h.price);
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);
    const priceRange = maxPrice - minPrice || 1; // Prevenir división por cero si es plano

    const width = 100;
    const height = 35; // Altura útil del SVG
    const padding = 2;

    const points = history.map((item, index) => {
      const x = (index / (history.length - 1)) * width;
      // SVG Y va de arriba a abajo. Mapear de forma invertida:
      const y = padding + (1 - (item.price - minPrice) / priceRange) * (height - 2 * padding);
      return { x, y, price: item.price, date: new Date(item.date).toLocaleDateString() };
    });

    // Construir línea de trazado (Path)
    let pathString = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length; i++) {
      pathString += ` L ${points[i].x.toFixed(1)},${points[i].y.toFixed(1)}`;
    }

    // Construir área de relleno (Fill)
    const fillString = `${pathString} L ${points[points.length - 1].x.toFixed(1)},40 L ${points[0].x.toFixed(1)},40 Z`;

    return { path: pathString, fill: fillString, points };
  };

  const sparkline = generateSparklineData();

  // --- 3. ACTUALIZAR PRECIO OBJETIVO ---
  const handleSaveTarget = () => {
    const val = parseFloat(newTargetInput);
    if (!isNaN(val) && val >= 0) {
      onUpdate({ targetPrice: val });
    }
    setIsEditingTarget(false);
  };

  // Abrir formulario de corrección manual
  const handleTriggerReview = () => {
    const title = prompt("Corregir Título del Producto:", product.title) || product.title;
    const priceStr = prompt("Corregir Precio Actual (€):", product.currentPrice) || product.currentPrice;
    const imgUrl = prompt("Corregir Enlace de Imagen (URL):", product.image) || product.image;
    
    const price = parseFloat(priceStr);
    if (title && !isNaN(price)) {
      onUpdate({
        title,
        currentPrice: price,
        image: imgUrl,
        needsReview: false,
        errorReason: ''
      });
    }
  };

  return (
    <article className="product-card glass-card" id={`card_${product.id}`} aria-labelledby={`title_${product.id}`}>
      
      {/* BADGE DE PORTAL */}
      <span className={`portal-badge ${product.portal}`} id={`badge_portal_${product.id}`}>
        <span className="badge-dot" aria-hidden="true"></span>
        {product.portal === 'amazon' ? '🍊 Amazon' : '🌐 Wallapop'}
      </span>

      {/* BADGE DE DESCUENTO SI BAJA DE META */}
      {isBelowTarget && (
        <span className="price-drop-badge" id={`badge_drop_${product.id}`}>
          🎯 ¡Chollo!
        </span>
      )}

      {/* CONTENEDOR DE IMAGEN */}
      <div className="product-img-wrapper">
        <img 
          src={product.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'} 
          alt={product.title} 
          className="product-img"
          loading="lazy"
        />
      </div>

      {/* CONTENIDO INTERNO */}
      <div className="product-content">
        {/* Título */}
        <h2 className="product-title" id={`title_${product.id}`} title={product.title}>
          {product.title}
        </h2>

        {/* Sección de Precios */}
        <div className="price-section">
          <span 
            className={`price-current ${isBelowTarget ? 'below-target' : ''}`}
            id={`price_curr_${product.id}`}
          >
            {product.currentPrice > 0 ? `${product.currentPrice.toFixed(2)}€` : 'Pendiente'}
          </span>
          {product.initialPrice !== product.currentPrice && product.initialPrice > 0 && (
            <span className="price-original">
              {product.initialPrice.toFixed(2)}€
            </span>
          )}
        </div>

        {/* Control del Precio Objetivo */}
        <div className="price-target-display">
          {isEditingTarget ? (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }} id={`edit_target_group_${product.id}`}>
              <input 
                type="number" 
                step="0.01"
                className="form-input" 
                style={{ padding: '4px 8px', width: '80px', fontSize: '12px' }}
                value={newTargetInput}
                onChange={(e) => setNewTargetInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveTarget()}
                autoFocus
                aria-label="Nuevo precio objetivo"
              />
              <button className="btn-buy" style={{ padding: '4px 8px', fontSize: '10px' }} onClick={handleSaveTarget}>
                💾
              </button>
            </div>
          ) : (
            <span 
              style={{ cursor: 'pointer' }} 
              onClick={() => { setNewTargetInput(product.targetPrice); setIsEditingTarget(true); }}
              title="Haz clic para modificar el precio objetivo"
              id={`target_val_${product.id}`}
            >
              Objetivo: <strong className="price-target-value">{product.targetPrice.toFixed(2)}€</strong> ✏️
            </span>
          )}
        </div>

        {/* Barra de progreso de rebaja */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div className="progress-container">
            <div 
              className={`progress-bar ${isBelowTarget ? 'success' : ''}`} 
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin="0"
              aria-valuemax="100"
            ></div>
          </div>
          <span style={{ fontSize: '10px', color: 'var(--text-secondary)', alignSelf: 'flex-end' }}>
            {isBelowTarget ? '¡Objetivo superado!' : `${progressPercent.toFixed(0)}% del descuento`}
          </span>
        </div>

        {/* Gráfico Sparkline de Historial SVG */}
        <div className="chart-container" title="Historial de fluctuación de precios">
          <svg className="sparkline-svg" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            {/* Gradientes SVG */}
            <defs>
              <linearGradient id={`grad-spark-${product.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isBelowTarget ? 'var(--color-success)' : 'var(--color-accent)'} stopOpacity="0.4" />
                <stop offset="100%" stopColor={isBelowTarget ? 'var(--color-success)' : 'var(--color-accent)'} stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Relleno */}
            <path 
              className={`sparkline-fill ${isBelowTarget ? 'success' : ''}`} 
              d={sparkline.fill} 
              fill={`url(#grad-spark-${product.id})`}
            />
            {/* Línea */}
            <path 
              className={`sparkline-path ${isBelowTarget ? 'success' : ''}`} 
              d={sparkline.path}
            />
          </svg>
        </div>

        {/* Banner de Validación Requerida (Fallback si falla el Scraping) */}
        {product.needsReview && (
          <button 
            id={`btn_review_${product.id}`}
            className="review-banner" 
            onClick={handleTriggerReview}
            title={`No pudimos recuperar datos de forma automatizada por: ${product.errorReason || 'Bloqueo o CAPTCHA'}. Pulsa aquí para corregirlo manualmente.`}
          >
            <span>⚠️ Corregir datos manualmente</span>
          </button>
        )}

        {/* Acciones de Tarjeta */}
        <div className={`card-actions ${isConfirmingDelete ? 'confirming' : ''}`}>
          {isConfirmingDelete ? (
            <div className="delete-confirm-wrapper" id={`confirm_group_${product.id}`}>
              <span className="delete-confirm-text">🗑️ ¿Eliminar?</span>
              <div className="delete-confirm-buttons">
                <button 
                  className="btn-confirm-delete"
                  onClick={() => {
                    onDelete(product.id);
                    setIsConfirmingDelete(false);
                  }}
                  id={`btn_confirm_del_${product.id}`}
                >
                  Sí, borrar
                </button>
                <button 
                  className="btn-cancel-delete"
                  onClick={() => setIsConfirmingDelete(false)}
                  id={`btn_cancel_del_${product.id}`}
                >
                  No
                </button>
              </div>
            </div>
          ) : (
            <>
              <a 
                href={product.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="btn-buy"
                id={`btn_buy_${product.id}`}
              >
                🛒 Ver en tienda
              </a>
              <button 
                className="btn-delete" 
                id={`btn_delete_${product.id}`}
                onClick={() => setIsConfirmingDelete(true)}
                title="Detener seguimiento de este artículo"
                aria-label="Detener seguimiento de producto"
              >
                🗑️ Eliminar
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
