import React, { useState, useEffect } from 'react';

function SettingsPanel({ settings, onSave }) {
  // Inicializar estados con valores de settings o por defecto
  const [phone, setPhone] = useState('');
  const [interval, setIntervalVal] = useState(60);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: 'success' }); // 'success' | 'error'

  // Sincronizar estados locales cuando los ajustes cargan desde el App principal
  useEffect(() => {
    if (settings) {
      setPhone(settings.alertPhone || '');
      setIntervalVal(settings.trackingIntervalMinutes || 60);
    }
  }, [settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage({ text: '', type: 'success' });

    // Validar formato básico de teléfono si se ha rellenado
    if (phone && !phone.startsWith('+')) {
      setMessage({
        text: '⚠️ Recuerda incluir el prefijo internacional (ej: +34 para España, ej: +34600123456)',
        type: 'error'
      });
      setIsSaving(false);
      return;
    }

    const val = parseInt(interval, 10);
    if (isNaN(val) || val <= 0) {
      setMessage({ text: '⚠️ La frecuencia de chequeo debe ser de al menos 1 minuto.', type: 'error' });
      setIsSaving(false);
      return;
    }

    try {
      const success = await onSave({
        ...settings,
        alertPhone: phone.trim(),
        trackingIntervalMinutes: val
      });

      if (success) {
        setMessage({
          text: '⚡ ¡Ajustes guardados e integrados en Google Cloud con éxito!',
          type: 'success'
        });
      } else {
        setMessage({
          text: '❌ Hubo un problema al guardar los ajustes en el servidor.',
          type: 'error'
        });
      }
    } catch (err) {
      setMessage({ text: '❌ Error inesperado al guardar.', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  // Presets rápidos para la frecuencia
  const handlePresetClick = (mins) => {
    setIntervalVal(mins);
  };

  return (
    <div className="glass-panel settings-panel" id="settings_container" style={{ padding: '30px', animation: 'fadeIn 0.5s ease-out' }}>
      <div>
        <h2 className="brand-title" style={{ fontSize: '24px', marginBottom: '8px', background: 'linear-gradient(90deg, #ffffff 0%, #39e58c 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          ⚙️ Centro de Configuración
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '25px' }}>
          Configura tus canales de alerta instantáneos y personaliza el intervalo de barridos automáticos en Google Cloud Scheduler.
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
        
        {/* SECCIÓN 1: CONFIGURACIÓN ALERTA SMS */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '15px' }} aria-labelledby="section_sms_title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>📱</span>
            <h3 className="settings-section-title" id="section_sms_title" style={{ margin: 0, fontSize: '18px', color: '#ffffff' }}>
              Alertas por Mensaje de Texto (SMS)
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label htmlFor="alert_phone" style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '500' }}>
              Número de teléfono destinatario:
            </label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                id="alert_phone"
                type="tel"
                placeholder="Ej: +34600123456"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{
                  flex: 1,
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  color: '#ffffff',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'var(--glow-green)';
                  e.target.style.boxShadow = '0 0 10px rgba(57, 229, 140, 0.2)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.target.style.boxShadow = 'none';
                }}
              />
              {phone && (
                <button
                  type="button"
                  onClick={() => setPhone('')}
                  style={{
                    background: 'rgba(235, 64, 52, 0.1)',
                    border: '1px solid rgba(235, 64, 52, 0.2)',
                    color: '#ff6b6b',
                    padding: '12px 15px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    transition: 'all 0.2s'
                  }}
                >
                  Borrar
                </button>
              )}
            </div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: '4px' }}>
              * Se requiere el formato internacional con el símbolo + al inicio. Dejar vacío para desactivar las alertas por SMS.
            </span>
          </div>
        </section>

        {/* SECCIÓN 2: FRECUENCIA DE BARRIDO MASIVO */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '15px' }} aria-labelledby="section_freq_title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>⏱️</span>
            <h3 className="settings-section-title" id="section_freq_title" style={{ margin: 0, fontSize: '18px', color: '#ffffff' }}>
              Frecuencia de Comprobación de Precios
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label htmlFor="check_interval" style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '500' }}>
              Comprobar precios cada (minutos):
            </label>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                id="check_interval"
                type="number"
                min="1"
                value={interval}
                onChange={(e) => setIntervalVal(e.target.value)}
                style={{
                  width: '120px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  padding: '12px',
                  color: '#ffffff',
                  fontSize: '14px',
                  textAlign: 'center',
                  outline: 'none',
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
                }}
              />
              
              {/* Selector interactivo con botones rápidos */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[15, 30, 60, 120, 360].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handlePresetClick(mins)}
                    style={{
                      background: interval === mins ? 'rgba(57, 229, 140, 0.15)' : 'rgba(255,255,255,0.03)',
                      border: interval === mins ? '1px solid var(--glow-green)' : '1px solid rgba(255,255,255,0.05)',
                      color: interval === mins ? 'var(--glow-green)' : 'var(--text-secondary)',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      fontWeight: interval === mins ? 'bold' : 'normal'
                    }}
                  >
                    {mins < 60 ? `${mins} min` : `${mins / 60} ${mins / 60 === 1 ? 'hora' : 'horas'}`}
                  </button>
                ))}
              </div>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Configurar un intervalo menor aumenta la reactividad para capturar ofertas relámpago en Amazon y Wallapop.
            </p>
          </div>
        </section>

        {/* FEEDBACK MENSAJES DE ESTADO */}
        {message.text && (
          <div
            style={{
              padding: '16px',
              borderRadius: '10px',
              fontSize: '13px',
              lineHeight: '1.5',
              background: message.type === 'success' ? 'rgba(57, 229, 140, 0.08)' : 'rgba(235, 64, 52, 0.08)',
              border: message.type === 'success' ? '1px solid rgba(57, 229, 140, 0.2)' : '1px solid rgba(235, 64, 52, 0.2)',
              color: message.type === 'success' ? '#39e58c' : '#ff6b6b',
              animation: 'slideIn 0.3s ease-out'
            }}
          >
            {message.text}
          </div>
        )}

        {/* BOTÓN DE ENVIAR */}
        <button
          type="submit"
          disabled={isSaving}
          className="btn-primary"
          style={{
            padding: '14px',
            fontSize: '15px',
            fontWeight: 'bold',
            letterSpacing: '0.5px',
            cursor: isSaving ? 'not-allowed' : 'pointer',
            background: isSaving ? 'rgba(57, 229, 140, 0.4)' : 'linear-gradient(135deg, #39e58c 0%, #15af61 100%)',
            border: 'none',
            borderRadius: '10px',
            boxShadow: '0 4px 15px rgba(57, 229, 140, 0.3)',
            transition: 'transform 0.2s, box-shadow 0.2s',
            alignSelf: 'flex-start',
            minWidth: '200px'
          }}
          onMouseEnter={(e) => {
            if (!isSaving) {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 6px 20px rgba(57, 229, 140, 0.5)';
            }
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'none';
            e.target.style.boxShadow = '0 4px 15px rgba(57, 229, 140, 0.3)';
          }}
        >
          {isSaving ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
              <span>Sincronizando...</span>
            </div>
          ) : (
            '💾 Guardar Ajustes'
          )}
        </button>

      </form>

      <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.06)', margin: '30px 0' }} />

      {/* GUÍA DE VARIABLES DE ENTORNO */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '15px' }} aria-labelledby="section_env_title">
        <h3 id="section_env_title" style={{ margin: 0, fontSize: '15px', color: '#ffffff', fontWeight: 'bold' }}>
          💡 Requisitos del Sistema (Entorno de Google Cloud)
        </h3>
        <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.04)', padding: '20px', borderRadius: '12px', fontSize: '12.5px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
          <p style={{ marginBottom: '12px' }}>
            Para que la mensajería SMS y la sincronización horaria funcionen plenamente en producción, asegúrate de configurar los siguientes elementos en la Consola de Google Cloud:
          </p>
          <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <li>
              <strong style={{ color: '#ffffff' }}>Variables de Twilio en Cloud Run:</strong> Agrega los secretos o variables de entorno:
              <br />
              <code style={{ background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', display: 'inline-block', marginTop: '4px' }}>
                TWILIO_ACCOUNT_SID | TWILIO_AUTH_TOKEN | TWILIO_PHONE_NUMBER
              </code>
            </li>
            <li>
              <strong style={{ color: '#ffffff' }}>Cuenta de Servicio del Contenedor:</strong> Asegúrate de que la identidad de tu servicio de Cloud Run tenga asignado el rol de <strong style={{ color: '#ffffff' }}>Administrador de Cloud Scheduler</strong> (`roles/cloudscheduler.admin`) para que pueda modificar la frecuencia en minutos de forma autónoma sin error.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}

export default SettingsPanel;
