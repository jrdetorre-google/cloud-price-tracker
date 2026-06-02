import React, { useState, useEffect } from 'react';

const LOADING_STEPS = [
  '🔍 Analizando dominio del enlace...',
  '☁️ Iniciando servicio de raspado...',
  '🛡️ Superando controles anti-bot...',
  '🖼️ Descargando imagen de portada...',
  '🏷️ Extrayendo precios y ofertas...'
];

function AddProductModal({ onClose, onAdded }) {
  const [urlInput, setUrlInput] = useState('');
  const [targetPriceInput, setTargetPriceInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loadingStep, setLoadingStep] = useState(0);

  // Efecto para ciclar los mensajes de carga de forma entretenida
  useEffect(() => {
    let interval;
    if (submitting) {
      interval = setInterval(() => {
        setLoadingStep(prev => (prev + 1) % LOADING_STEPS.length);
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Validaciones sencillas
    if (!urlInput) {
      setErrorMsg("Por favor, introduce un enlace de Amazon o Wallapop.");
      return;
    }
    
    const parsedTarget = parseFloat(targetPriceInput);
    if (isNaN(parsedTarget) || parsedTarget <= 0) {
      setErrorMsg("El precio objetivo debe ser un número superior a 0.");
      return;
    }

    setSubmitting(true);
    setLoadingStep(0);

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput,
          targetPrice: parsedTarget
        })
      });

      const data = await res.json();
      
      if (res.ok) {
        // Todo fue bien
        onAdded();
      } else {
        setErrorMsg(data.error || "Fallo en el servidor al procesar el enlace.");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("No se pudo conectar con el servidor Express. Verifica tu red.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} id="add_modal_backdrop">
      <div className="modal-window glass-panel" onClick={(e) => e.stopPropagation()} id="add_modal_window" role="dialog" aria-modal="true" aria-labelledby="modal_add_title">
        
        {/* ENCABEZADO */}
        <div className="modal-header">
          <h2 className="modal-title" id="modal_add_title">🔍 Rastrear Nuevo Enlace</h2>
          <button className="btn-close" onClick={onClose} aria-label="Cerrar modal">&times;</button>
        </div>

        {/* CONTENIDO CARGANDO OVERLAY */}
        {submitting ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 0', gap: '20px' }}>
            <div className="spinner spinner-large" style={{ borderColor: 'rgba(147, 51, 234, 0.1)', borderTopColor: 'var(--color-accent)' }}></div>
            <p style={{ color: '#ffffff', fontWeight: '600', animation: 'pulse-slow 1s infinite alternate' }}>
              {LOADING_STEPS[loadingStep]}
            </p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '11px', textAlign: 'center', maxWidth: '300px' }}>
              Nuestro backend está analizando la web en tiempo real. Esto puede demorar unos segundos.
            </p>
          </div>
        ) : (
          /* FORMULARIO ESTÁNDAR */
          <form onSubmit={handleSubmit}>
            
            {/* Campo URL */}
            <div className="form-group">
              <label htmlFor="input_product_url" className="form-label">Enlace del Producto (Amazon o Wallapop)</label>
              <input 
                type="url" 
                id="input_product_url"
                className="form-input" 
                placeholder="https://www.amazon.es/dp/... o https://es.wallapop.com/item/..." 
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                required
                autoFocus
                aria-describedby="url_helper"
              />
              <span className="form-helper" id="url_helper">Acepta enlaces completos, abreviados o URLs del móvil.</span>
            </div>

            {/* Campo Precio Objetivo */}
            <div className="form-group">
              <label htmlFor="input_target_price" className="form-label">Precio Objetivo Deseado</label>
              <div className="form-input-price-wrapper">
                <input 
                  type="number" 
                  step="0.01"
                  id="input_target_price"
                  className="form-input" 
                  style={{ width: '100%', paddingRight: '40px' }}
                  placeholder="Ej: 149.99" 
                  value={targetPriceInput}
                  onChange={(e) => setTargetPriceInput(e.target.value)}
                  required
                />
                <span className="form-input-price-symbol" aria-hidden="true">€</span>
              </div>
              <span className="form-helper">Te enviaremos una notificación cuando el precio actual alcance o baje de este valor.</span>
            </div>

            {/* Mensaje de Error */}
            {errorMsg && (
              <div style={{ color: 'var(--color-danger)', fontSize: '13px', background: 'rgba(255, 74, 107, 0.1)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255, 74, 107, 0.2)', marginBottom: '15px' }} role="alert">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Footer de Botones */}
            <div className="modal-footer">
              <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn-primary" id="submit_new_link_btn">⚡ Rastrear Producto</button>
            </div>

          </form>
        )}

      </div>
    </div>
  );
}

export default AddProductModal;
