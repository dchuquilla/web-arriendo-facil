/* global window, document, fetch, FormData, sessionStorage, localStorage, URLSearchParams */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      fn();
    }
  }

  ready(function init() {
    var cfg = window.afGuestProfile || {};
    if (!cfg.ajaxUrl) {
      cfg.ajaxUrl = (window.ajaxurl || '/wp-admin/admin-ajax.php');
    }

    var i18n = cfg.i18n || {};
    var form = document.getElementById('af-guest-profile-form');
    var statusEl = document.getElementById('af-guest-profile-status');
    var loadingEl = document.getElementById('af-guest-profile-loading');
    var contextEl = document.getElementById('af-guest-profile-context');
    var submitBtn = document.getElementById('af-guest-profile-submit');
    var actionsEl = form ? form.querySelector('.af-guest-profile-actions') : null;
    var submitLabel = submitBtn ? (submitBtn.querySelector('[data-agp-submit-label]') || submitBtn) : null;
    var cancelBtn = null;
    var g = (window.gsap && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) ? window.gsap : null;

    if (!form || !submitBtn) return;

    function getUrlParam(name) {
      var params = new URLSearchParams(window.location.search || '');
      var value = params.get(name) || params.get('amp;' + name) || '';

      if (!value && window.location.hash && window.location.hash.indexOf('=') !== -1) {
        var hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        value = hashParams.get(name) || hashParams.get('amp;' + name) || '';
      }

      return String(value || '').trim();
    }

    var selector = getUrlParam('selector');
    var token = getUrlParam('token');
    var draftKey = '';
    // Nombre y teléfono vienen SIEMPRE del servidor (nunca de un borrador ni del autocompletado del navegador).
    var DRAFT_SENSITIVE_FIELDS = ['id_number', 'id_type', 'phone', 'email', 'birth_city', 'nationality', 'name'];
    var autosaveTimer = null;
    var submitStageTimer = null;
    var activeSubmit = null;

    function ensureCancelButton() {
      if (!actionsEl || cancelBtn) return;
      cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.id = 'af-guest-profile-cancel';
      cancelBtn.className = 'agp-btn agp-btn--ghost';
      cancelBtn.textContent = i18n.cancel || 'Cancelar envio';
      cancelBtn.setAttribute('hidden', 'hidden');

      cancelBtn.addEventListener('click', function () {
        if (!activeSubmit || typeof activeSubmit.abort !== 'function') return;
        activeSubmit.abortedByUser = true;
        showStatus(i18n.manualCancel || 'Cancelaste el envio. Puedes revisar tus datos y volver a intentarlo.', true);
        setLoading(false);
        activeSubmit.abort('manual');
      });

      actionsEl.appendChild(cancelBtn);
    }

    function showStatus(message, isError) {
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.className = 'agp-status af-guest-profile-status ' + (isError ? 'is-error' : 'is-success');
      statusEl.removeAttribute('hidden');
      if (isError) {
        if (statusEl.scrollIntoView) statusEl.scrollIntoView({ block: 'center', behavior: g ? 'smooth' : 'auto' });
        if (g) g.fromTo(statusEl, { x: 0 }, { keyframes: { x: [0, -8, 7, -5, 3, 0] }, duration: 0.45, ease: 'none', clearProps: 'transform' });
      }
    }

    function clearStatus() {
      if (!statusEl) return;
      statusEl.textContent = '';
      statusEl.className = 'agp-status af-guest-profile-status';
      statusEl.setAttribute('hidden', 'hidden');
    }

    function setFormDisabled(disabled) {
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el) return;
        if (cancelBtn && el === cancelBtn) return;
        el.disabled = !!disabled;
      });
    }

    function setLoading(loading, loadingText, submitText) {
      if (loadingEl) {
        if (loadingText) {
          loadingEl.textContent = loadingText;
        }
        if (loading) {
          loadingEl.removeAttribute('hidden');
          loadingEl.setAttribute('aria-live', 'polite');
        } else {
          loadingEl.setAttribute('hidden', 'hidden');
        }
      }
      setFormDisabled(loading);
      submitLabel.textContent = loading
        ? (submitText || i18n.sendingStep1 || i18n.sending || 'Enviando datos...')
        : (i18n.submit || 'Enviar mi información');
      if (cancelBtn) {
        if (loading) cancelBtn.removeAttribute('hidden');
        else cancelBtn.setAttribute('hidden', 'hidden');
      }
      // Al reactivar el formulario, el campo de extranjeros solo queda activo si aplica.
      if (!loading && typeof syncForeign === 'function') syncForeign();
    }

    function fetchWithTimeout(url, options, timeoutMs) {
      var supportsAbort = typeof window.AbortController === 'function';
      var controller = supportsAbort ? new window.AbortController() : null;
      var timerId = null;
      var abortReason = '';

      if (controller) {
        options = Object.assign({}, options, { signal: controller.signal });
      }

      timerId = window.setTimeout(function () {
        abortReason = 'timeout';
        if (controller) {
          controller.abort();
        }
      }, Math.max(1000, timeoutMs || 45000));

      var request = fetch(url, options).catch(function (error) {
        if (error && error.name === 'AbortError' && !error.afAbortReason) {
          error.afAbortReason = abortReason || 'manual';
        }
        throw error;
      }).finally(function () {
        if (timerId) {
          window.clearTimeout(timerId);
        }
      });

      return {
        promise: request,
        abort: function (reason) {
          abortReason = reason || 'manual';
          if (controller) {
            controller.abort();
          }
        },
      };
    }

    function postFormData(data) {
      var fd = new FormData();
      Object.keys(data).forEach(function (k) {
        if (data[k] !== null && data[k] !== undefined && data[k] !== '') {
          fd.append(k, data[k]);
        }
      });
      return fetchWithTimeout(cfg.ajaxUrl, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      }, 30000).promise.then(function (response) {
        return parseResponseJson(response)
          .then(function (parsedPayload) {
            return { status: response.status, payload: parsedPayload };
          });
      });
    }

    function parseJsonFromText(rawText) {
      if (!rawText) return {};

      try {
        return JSON.parse(rawText);
      } catch (e) {
        var firstBrace = rawText.indexOf('{');
        var lastBrace = rawText.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          var fragment = rawText.slice(firstBrace, lastBrace + 1);
          try {
            return JSON.parse(fragment);
          } catch (inner) {
            return {};
          }
        }
        return {};
      }
    }

    function parseResponseJson(response) {
      return response.text().catch(function () { return ''; })
        .then(function (rawText) {
          return parseJsonFromText(rawText);
        });
    }

    function isTimeoutError(error) {
      return !!(error && (error.name === 'AbortError' || /timeout/i.test(String(error.message || ''))) && error.afAbortReason === 'timeout');
    }

    function isManualAbort(error) {
      return !!(error && error.name === 'AbortError' && error.afAbortReason === 'manual');
    }

    function buildHttpErrorMessage(status, fallbackMessage) {
      if (status === 400) return fallbackMessage || (i18n.error400 || 'Revisa los datos ingresados e intenta nuevamente.');
      if (status === 403) return i18n.error403 || 'Tu sesion expiro, recarga la pagina.';
      if (status === 413) return i18n.error413 || 'Los archivos son demasiado grandes. Reduce su tamano e intenta nuevamente.';
      if (status >= 500) return i18n.error500 || 'Tuvimos un problema en el servidor. Intentalo nuevamente.';
      if (status >= 400) return fallbackMessage || (i18n.errorGeneric || 'No se pudo completar la solicitud en este momento.');
      return fallbackMessage || '';
    }

    function sendProfileForm(fd) {
      var request = fetchWithTimeout(cfg.ajaxUrl, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      }, 420000);

      return {
        abort: request.abort,
        promise: request.promise.then(function (response) {
          return parseResponseJson(response).then(function (parsedPayload) {
            return { status: response.status, payload: parsedPayload };
          });
        }),
      };
    }

    function setFieldValue(name, value) {
      if (form.elements[name] && value !== null && value !== undefined && value !== '') {
        form.elements[name].value = value;
      }
    }

    function getFieldValue(name) {
      var field = form.elements[name];
      if (!field || typeof field.value === 'undefined' || field.value === null) return '';
      return String(field.value).trim();
    }

    function readDraft() {
      if (!draftKey) return;
      try {
        var raw = sessionStorage.getItem(draftKey);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        Object.keys(parsed).forEach(function (name) {
          if (form.elements[name] && form.elements[name].type !== 'file') {
            form.elements[name].value = parsed[name];
          }
        });
      } catch (e) { /* ignore corrupt draft */ }
    }

    function writeDraft() {
      if (!draftKey) return;
      var snapshot = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.type === 'file' || el.type === 'submit' || el.type === 'button' || el.type === 'password' || el.type === 'hidden') return;
        if (DRAFT_SENSITIVE_FIELDS.indexOf(el.name) !== -1) return;
        snapshot[el.name] = el.value;
      });
      try { sessionStorage.setItem(draftKey, JSON.stringify(snapshot)); }
      catch (e) { /* storage full */ }
    }

    function scheduleDraftSave() {
      if (autosaveTimer) window.clearTimeout(autosaveTimer);
      autosaveTimer = window.setTimeout(writeDraft, 180);
    }

    function fileChosen(name) {
      var el = form.elements.namedItem(name);
      return !!(el && !el.disabled && el.files && el.files.length > 0);
    }

    var MAX_FILE_BYTES = 10 * 1024 * 1024;

    function fileProblem(name) {
      var el = form.elements.namedItem(name);
      if (!el || el.disabled || !el.files || !el.files.length) return '';
      var file = el.files[0];
      if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) return 'El archivo "' + file.name + '" debe ser un PDF.';
      if (file.size > MAX_FILE_BYTES) return 'El archivo "' + file.name + '" supera los 10 MB.';
      return '';
    }

    function isForeign() {
      var nat = getFieldValue('nationality');
      return nat !== '' && nat.toLowerCase() !== 'ecuatoriana';
    }

    function validateBeforeSubmit() {
      var phone = getFieldValue('phone');
      var idType = getFieldValue('id_type') || 'cedula';
      var idNumber = getFieldValue('id_number');
      var name = String(getFieldValue('name') || '').trim();

      if (!name) return 'El nombre completo es obligatorio.';
      if (name.length < 5 || name.length > 80) return 'El nombre debe tener entre 5 y 80 caracteres.';
      if (!/^[A-Za-zÀ-ÿÑñ]+(?:\s+[A-Za-zÀ-ÿÑñ]+)+$/.test(name)) {
        return 'Ingresa nombres y apellidos completos, solo letras (mínimo dos palabras).';
      }
      var blocked = ['mierda','puta','puto','carajo','maldito','maldita','estupido','estupida','idiota','pendejo','pendeja','marica','coño','cabron','cabrón','joder','gilipollas','fuck','shit','bitch','asshole','damn'];
      var nameLower = name.toLowerCase();
      for (var i = 0; i < blocked.length; i++) {
        if (nameLower.indexOf(blocked[i]) !== -1) {
          return 'El nombre contiene lenguaje no permitido.';
        }
      }

      if (!phone) return 'El teléfono es obligatorio.';
      if (!/^\d{7,10}$/.test(phone)) return 'El teléfono debe tener entre 7 y 10 dígitos, solo números.';

      if (!idNumber) return 'El número de identificación es obligatorio.';
      if (idType === 'cedula' && !/^\d{10}$/.test(idNumber)) return 'La cédula debe tener 10 dígitos.';
      if (idType === 'ruc' && !/^\d{13}$/.test(idNumber)) return 'El RUC debe tener 13 dígitos.';
      if (idType === 'pasaporte' && !/^[A-Za-z0-9]{6,12}$/.test(idNumber.replace(/[\s-]/g, ''))) {
        return 'El pasaporte debe tener entre 6 y 12 caracteres alfanuméricos.';
      }

      if (!getFieldValue('nationality')) return 'Selecciona tu nacionalidad.';
      if (!getFieldValue('income_range')) return 'Selecciona tu rango de ingresos.';

      var fileNames = ['guest_cedula_papeleta_pdf', 'guest_certificado_laboral_pdf', 'guest_certificado_bancario_pdf', 'guest_antecedentes_penales_pdf'];
      for (var f = 0; f < fileNames.length; f++) {
        var problem = fileProblem(fileNames[f]);
        if (problem) return problem;
      }
      if (!fileChosen('guest_cedula_papeleta_pdf')) return 'Adjunta la copia de tu documento de identidad en PDF.';
      if (!fileChosen('guest_certificado_laboral_pdf') && !fileChosen('guest_certificado_bancario_pdf')) {
        return 'Adjunta un comprobante de ingresos en PDF: certificado laboral o certificado bancario.';
      }
      if (isForeign() && !fileChosen('guest_antecedentes_penales_pdf')) {
        return 'Para extranjeros, adjunta el certificado de antecedentes penales en PDF.';
      }

      var read = form.elements.namedItem('consent_read');
      var agree = form.elements.namedItem('consent_agree');
      if ((read && !read.checked) || (agree && !agree.checked)) {
        return 'Marca las dos casillas de consentimiento para continuar.';
      }

      return '';
    }

    var ID_HINTS = {
      cedula: 'Solo números: 10 dígitos para cédula.',
      ruc: 'Solo números: 13 dígitos para RUC.',
      pasaporte: 'Entre 6 y 12 letras o números.'
    };

    function syncIdType() {
      var type = getFieldValue('id_type') || 'cedula';
      var input = form.elements.namedItem('id_number');
      var hint = document.getElementById('af-gp-id-hint');
      if (input) {
        input.maxLength = type === 'ruc' ? 13 : (type === 'pasaporte' ? 12 : 10);
        input.inputMode = type === 'pasaporte' ? 'text' : 'numeric';
      }
      if (hint) hint.textContent = ID_HINTS[type] || ID_HINTS.cedula;
    }

    function syncForeign() {
      var box = document.getElementById('af-gp-foreign');
      var input = form.elements.namedItem('guest_antecedentes_penales_pdf');
      var foreign = isForeign();
      if (box) box.hidden = !foreign;
      if (input) {
        input.disabled = !foreign;
        input.required = foreign;
        if (!foreign) input.value = '';
      }
    }

    var idTypeEl = form.elements.namedItem('id_type');
    var nationalityEl = form.elements.namedItem('nationality');
    if (idTypeEl) idTypeEl.addEventListener('change', syncIdType);
    if (nationalityEl) nationalityEl.addEventListener('change', syncForeign);
    syncIdType();
    syncForeign();

    /* ── Avance ─────────────────────────────────────────────────────── */

    var progressEl = document.querySelector('[data-agp-progress]');
    var progressBar = progressEl ? progressEl.querySelector('[data-agp-progress-bar]') : null;
    var progressFill = progressBar ? progressBar.querySelector('i') : null;
    var progressPct = progressEl ? progressEl.querySelector('[data-agp-progress-pct]') : null;
    var progressText = progressEl ? progressEl.querySelector('[data-agp-progress-text]') : null;

    function updateProgress() {
      if (!progressEl) return;
      var checks = [
        getFieldValue('name').length >= 5,
        /^\d{7,10}$/.test(getFieldValue('phone')),
        getFieldValue('id_number') !== '',
        getFieldValue('nationality') !== '',
        getFieldValue('income_range') !== '',
        fileChosen('guest_cedula_papeleta_pdf'),
        fileChosen('guest_certificado_laboral_pdf') || fileChosen('guest_certificado_bancario_pdf')
      ];
      if (isForeign()) checks.push(fileChosen('guest_antecedentes_penales_pdf'));
      var read = form.elements.namedItem('consent_read');
      var agree = form.elements.namedItem('consent_agree');
      checks.push(!!(read && read.checked), !!(agree && agree.checked));

      var done = checks.filter(Boolean).length;
      var pct = Math.round((done / checks.length) * 100);
      if (progressPct) progressPct.textContent = pct + '%';
      if (progressText) progressText.textContent = pct === 100 ? 'Todo listo para enviar' : (done + ' de ' + checks.length + ' pasos');
      if (progressBar) progressBar.setAttribute('aria-valuenow', String(pct));
      if (progressFill) {
        if (g) g.to(progressFill, { scaleX: pct / 100, duration: 0.45, ease: 'power3.out', overwrite: true });
        else progressFill.style.transform = 'scaleX(' + (pct / 100) + ')';
      }
    }

    /* ── Cargadores de archivo ──────────────────────────────────────── */

    Array.prototype.forEach.call(form.querySelectorAll('[data-agp-drop]'), function (drop) {
      var input = drop.querySelector('input[type="file"]');
      var hint = drop.querySelector('[data-agp-drop-hint]');
      var clear = drop.querySelector('[data-agp-drop-clear]');
      var zone = drop.querySelector('.agp-drop__zone');

      function render() {
        var problem = input.files && input.files.length ? fileProblem(input.name) : '';
        drop.classList.toggle('is-invalid', !!problem);
        if (problem) {
          input.value = '';
          hint.textContent = problem;
          clear.hidden = true;
          drop.classList.remove('is-filled');
          if (g) g.fromTo(drop, { x: 0 }, { keyframes: { x: [0, -7, 6, -4, 2, 0] }, duration: 0.4, ease: 'none', clearProps: 'transform' });
        } else if (input.files && input.files.length) {
          var f = input.files[0];
          hint.textContent = f.name + ' · ' + (f.size / 1048576 < 0.1 ? '<0,1' : (f.size / 1048576).toFixed(1).replace('.', ',')) + ' MB';
          clear.hidden = false;
          drop.classList.add('is-filled');
          if (g) g.fromTo(drop.querySelector('.agp-drop__icon'), { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)', clearProps: 'transform' });
        } else {
          hint.textContent = hint.getAttribute('data-default') || '';
          clear.hidden = true;
          drop.classList.remove('is-filled');
        }
        updateProgress();
      }

      input.addEventListener('change', render);
      clear.addEventListener('click', function () { input.value = ''; render(); input.focus(); });

      ['dragenter', 'dragover'].forEach(function (type) {
        zone.addEventListener(type, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
      });
      ['dragleave', 'drop'].forEach(function (type) {
        zone.addEventListener(type, function () { drop.classList.remove('is-over'); });
      });
      zone.addEventListener('drop', function (e) {
        e.preventDefault();
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length && !input.disabled) {
          input.files = e.dataTransfer.files;
          render();
        }
      });
    });

    form.addEventListener('input', updateProgress);
    form.addEventListener('change', updateProgress);

    /* ── Entrada animada (GSAP del sitio; sin él todo se ve igual) ───── */

    function intro() {
      if (!g) return;
      var clear = 'transform,opacity,visibility';
      g.timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-agp-hero] > *', { opacity: 0, y: 18, duration: 0.55, stagger: 0.08, clearProps: clear })
        .from('[data-agp-progress]', { opacity: 0, y: 14, duration: 0.45, clearProps: clear }, '-=0.3')
        .from('[data-agp-section]', { opacity: 0, y: 26, duration: 0.55, stagger: 0.12, clearProps: clear }, '-=0.25');
    }

    function showSuccess(message) {
      var box = document.getElementById('agp-success');
      if (!box) return;
      var text = box.querySelector('[data-agp-success-text]');
      if (text && message) text.textContent = message;
      if (progressEl) progressEl.hidden = true;
      box.hidden = false;
      if (box.scrollIntoView) box.scrollIntoView({ block: 'start', behavior: g ? 'smooth' : 'auto' });
      if (!g) return;
      g.from(box, { opacity: 0, y: 24, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' });
      g.from(box.querySelector('.agp-success__badge'), { scale: 0, rotate: -25, duration: 0.7, delay: 0.15, ease: 'back.out(2.2)', clearProps: 'transform' });
      g.from(box.querySelectorAll('h2, p, a'), { opacity: 0, y: 12, duration: 0.4, stagger: 0.08, delay: 0.3, clearProps: 'transform,opacity' });
    }

    function setContext(data) {
      if (!contextEl) return;
      var parts = [];
      if (data.property) parts.push('Inmueble: ' + data.property);
      if (data.expires_at) parts.push('Enlace válido hasta: ' + data.expires_at);
      contextEl.textContent = parts.join(' | ');
    }

    function bootstrapTokenValidation() {
      if (!selector || !token) {
        showStatus('Token incompleto.', true);
        setFormDisabled(true);
        submitBtn.disabled = true;
        return;
      }

      setFieldValue('selector', selector);
      setFieldValue('token', token);
      draftKey = 'af_guest_profile_draft_v2_' + selector; // v2: ignora borradores viejos que guardaron un nombre autocompletado
      setLoading(true, i18n.validatingLink || 'Validando enlace seguro...', i18n.sending || 'Enviando...');

      postFormData({
        action: 'af_validate_guest_profile_token',
        selector: selector,
        token: token,
      }).then(function (result) {
        setLoading(false);
        var payload = result.payload || {};
        var data = payload.data || {};

        if (!payload.success) {
          showStatus(data.message || 'No se pudo validar el enlace de onboarding.', true);
          submitBtn.disabled = true;
          return;
        }

        // Se escribe siempre, aunque el navegador haya restaurado o autocompletado otro valor al recargar.
        if (form.elements.namedItem('name')) form.elements.namedItem('name').value = data.name || '';
        if (form.elements.namedItem('phone')) form.elements.namedItem('phone').value = String(data.phone || '').replace(/\D+/g, '');
        var emailEl = document.getElementById('af-gp-email');
        if (emailEl && data.email) emailEl.value = data.email;
        setContext(data);
        readDraft();
        updateProgress();
        clearStatus();
      }).catch(function () {
        setLoading(false);
        showStatus('Error de red al validar el enlace. Intenta de nuevo.', true);
        submitBtn.disabled = true;
      });
    }

    form.addEventListener('input', scheduleDraftSave);
    form.addEventListener('change', scheduleDraftSave);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearStatus();

      if (activeSubmit) {
        return;
      }

      var resolvedSelector = getFieldValue('selector') || selector;
      var resolvedToken = getFieldValue('token') || token;

      if (!resolvedSelector || !resolvedToken) {
        showStatus('Token incompleto.', true);
        return;
      }

      var preValidation = validateBeforeSubmit();
      if (preValidation) {
        showStatus(preValidation, true);
        return;
      }

      var fd = new FormData(form);

      setLoading(true, i18n.sendingStep1 || 'Enviando datos...', i18n.sendingStep1 || 'Enviando datos...');

      if (submitStageTimer) {
        window.clearTimeout(submitStageTimer);
      }
      submitStageTimer = window.setTimeout(function () {
        if (activeSubmit) {
          setLoading(true, i18n.sendingStep2 || 'Subiendo tus documentos, esto puede tardar un momento.', i18n.sendingStep2 || 'Subiendo documentos...');
        }
      }, 1400);

      fd.delete('selector');
      fd.delete('token');
      fd.append('selector', resolvedSelector);
      fd.append('token', resolvedToken);
      fd.append('action', 'af_submit_guest_profile_by_token');
      activeSubmit = sendProfileForm(fd);

      activeSubmit.promise.then(function (result) {
        if (activeSubmit && activeSubmit.abortedByUser) {
          return;
        }

        var payload = result.payload || {};
        var data = payload.data || {};

        if (!payload.success) {
          showStatus(buildHttpErrorMessage(result.status, data.message || 'No se pudo enviar tu información.'), true);
          return;
        }

        try { if (draftKey) { sessionStorage.removeItem(draftKey); localStorage.removeItem(draftKey); } } catch (e) { /* noop */ }

        var documents = Array.isArray(data.uploaded_documents) ? data.uploaded_documents.length : 0;
        var message = data.message || (i18n.success || 'Información enviada correctamente.');
        if (documents > 0) message += ' Documentos subidos: ' + documents + '.';
        clearStatus();
        setLoading(false);

        // Task 7: Cerrar formulario y evitar reenvío/inspección tras éxito.
        try {
          // Vaciar campos sensibles antes de remover el DOM.
          Array.prototype.forEach.call(form.querySelectorAll('input, textarea, select'), function (el) {
            if (el.type === 'file') {
              el.value = '';
            } else {
              el.value = '';
            }
          });
          // Remover completamente el formulario del DOM.
          if (form.parentNode) {
            form.parentNode.removeChild(form);
          }
        } catch (e) { /* noop */ }

        if (contextEl && contextEl.parentNode) {
          contextEl.parentNode.removeChild(contextEl);
        }
        showSuccess(message);

        // Limpiar tokens de la URL para prevenir reuso.
        try {
          if (window.history && typeof window.history.replaceState === 'function') {
            var cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
          }
        } catch (e) { /* noop */ }

        // Prevenir volver atrás con caché del navegador.
        window.addEventListener('pageshow', function (evt) {
          if (evt.persisted) {
            window.location.reload();
          }
        });
      }).catch(function (error) {
        if (isTimeoutError(error)) {
          showStatus(i18n.timeout || 'La solicitud tardo demasiado, intentalo nuevamente.', true);
          return;
        }
        if (isManualAbort(error) || (activeSubmit && activeSubmit.abortedByUser)) {
          showStatus(i18n.manualCancel || 'Cancelaste el envio. Puedes revisar tus datos y volver a intentarlo.', true);
          return;
        }
        showStatus(i18n.networkError || 'Error de red al enviar tu información.', true);
      }).finally(function () {
        if (submitStageTimer) {
          window.clearTimeout(submitStageTimer);
          submitStageTimer = null;
        }
        setLoading(false);
        activeSubmit = null;
      });
    });

    ensureCancelButton();
    updateProgress();
    intro();
    bootstrapTokenValidation();
  });
})();
