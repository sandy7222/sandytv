// Manejo con las flechas y el botón Atrás del control, como lo pide Titan OS para una app.
//
// En el navegador del Philips las flechas mueven el puntero y NO llegan como teclas (docs/CONTROL_PHILIPS.md), así que
// ahí nada de esto se activa. Atrás solo se maneja cuando la página se abre como app (dirección con ?app); en el
// navegador lo sigue resolviendo el navegador.
(function (w) {
  var d = w.document;
  var FLECHAS = { ArrowLeft: 'izquierda', ArrowUp: 'arriba', ArrowRight: 'derecha', ArrowDown: 'abajo' };
  var CODIGOS = { 37: 'izquierda', 38: 'arriba', 39: 'derecha', 40: 'abajo' };

  function direccion(e) { return FLECHAS[e.key] || CODIGOS[e.keyCode] || ''; }
  // Atrás: 8 en Philips, 461 en JVC; el resto son otros televisores y la tecla Esc de la PC.
  function esAtras(e) {
    return e.key === 'GoBack' || e.key === 'BrowserBack' || e.key === 'Escape' ||
      [8, 27, 166, 461, 10009].indexOf(e.keyCode) >= 0;
  }

  // Entre los rectángulos, el que conviene elegir al apretar una flecha parado en el número "actual". -1 si no hay.
  function vecino(cajas, actual, dir) {
    var a = cajas[actual], horizontal = dir === 'izquierda' || dir === 'derecha', elegido = -1, mejor = Infinity;
    cajas.forEach(function (c, i) {
      if (i === actual) return;
      var avance = dir === 'derecha' ? c.left - (a.left + a.width)
        : dir === 'izquierda' ? a.left - (c.left + c.width)
        : dir === 'abajo' ? c.top - (a.top + a.height)
        : a.top - (c.top + c.height);
      if (avance < -1) return; // no está para ese lado
      var ini = horizontal ? 'top' : 'left', largo = horizontal ? 'height' : 'width';
      var desvio = Math.max(0, c[ini] - (a[ini] + a[largo]), a[ini] - (c[ini] + c[largo]));
      var centros = Math.abs((c[ini] + c[largo] / 2) - (a[ini] + a[largo] / 2));
      var puntaje = Math.max(0, avance) + desvio * 3 + centros * 0.1;
      if (puntaje < mejor) { mejor = puntaje; elegido = i; }
    });
    return elegido;
  }

  // Atrás va cerrando de a un paso; recién en la pantalla principal pregunta si querés salir.
  function queHacerAtras(s) {
    if (!s.app) return 'nada';
    if (s.salirAbierto) return 'cerrarSalir';
    if (s.capaHistorial) return 'historial';
    if (s.panel) return 'panel';
    if (s.busqueda) return 'busqueda';
    if (s.subpagina) return 'inicio';
    return 'preguntar';
  }

  function salir() {
    if (w.SmartTvA_API && w.SmartTvA_API.exit) w.SmartTvA_API.exit(); // la salida de Titan OS
    else w.close();
  }

  w.SandyFlechas = { direccion: direccion, esAtras: esAtras, vecino: vecino, queHacerAtras: queHacerAtras, salir: salir };
  if (!d || /[?&]solo=/.test(w.location.search)) return; // la app del Noblex maneja sus teclas ella misma

  var app = /[?&]app\b/.test(w.location.search);
  try { if (app) w.sessionStorage.setItem('sandytv_app', '1'); else app = w.sessionStorage.getItem('sandytv_app') === '1'; } catch (e) {}

  var ELEGIBLES = 'button, input, select, a[href], [tabindex]:not([tabindex="-1"])';
  // Lo que está encima del resto, de arriba hacia abajo: las flechas se quedan dentro de lo primero que esté abierto.
  var CAPAS = ['#salir.ver', '#panelListas.ver', '#panelYt.ver', '#panelBus.ver', '#menuCab.ver', '#panelProg.ver', '#sala.ver', '#ficha.ver', '#reproductor.activo'];

  function zona() {
    for (var i = 0; i < CAPAS.length; i++) {
      var capa = d.querySelector(CAPAS[i]);
      if (capa) return CAPAS[i] === '#reproductor.activo' ? d.querySelector('#controles.ver') : capa;
    }
    return d.body;
  }
  function seVe(el) {
    var r = el.getBoundingClientRect();
    return !el.disabled && r.width > 0 && r.height > 0 && w.getComputedStyle(el).visibility !== 'hidden';
  }
  function marcarFoco() {
    if (d.getElementById('estiloFlechas')) return;
    var s = d.createElement('style'); s.id = 'estiloFlechas';
    s.textContent = 'button:focus, input:focus, select:focus, [tabindex]:focus { outline:4px solid #66f4df !important; outline-offset:2px; }';
    d.head.appendChild(s);
  }
  function enfocar(el) {
    el.focus({ preventScroll: true });
    if (!el.closest('#reproductor')) el.scrollIntoView({ block: el.matches('.peli, .vid') ? 'center' : 'nearest', inline: 'nearest' });
  }
  function mover(dir) {
    var z = zona(); if (!z) return false;
    var lista = Array.prototype.filter.call(z.querySelectorAll(ELEGIBLES), seVe);
    if (!lista.length) return false;
    marcarFoco();
    var i = lista.indexOf(d.activeElement);
    if (i < 0) { // todavía no hay nada elegido: se empieza por lo principal de la pantalla
      var principal = ['.canal', '#bVer', '.peli', '.vid'].map(function (s) { return lista.filter(function (el) { return el.matches(s); })[0]; }).filter(Boolean)[0];
      enfocar(principal || lista[0]); return true;
    }
    var j = vecino(lista.map(function (el) { return el.getBoundingClientRect(); }), i, dir);
    if (j < 0) return false;
    enfocar(lista[j]); return true;
  }

  /* ---------- ¿Querés salir? ---------- */
  var antes = null;
  function cerrarSalir() {
    var c = d.getElementById('salir'); if (c) c.parentNode.removeChild(c);
    if (antes && antes.focus) antes.focus();
  }
  function preguntar() {
    antes = d.activeElement; marcarFoco();
    var c = d.createElement('div'); c.id = 'salir'; c.className = 'ver';
    c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true');
    c.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:50;display:flex;align-items:center;justify-content:center;background:#000a';
    c.innerHTML = '<div style="background:#10182b;color:#fff;border-radius:18px;padding:32px 44px;text-align:center;font-size:26px">' +
      '<p style="margin:0 0 24px">¿Querés salir de Sandy TV?</p>' +
      '<button type="button" id="salirNo" style="font-size:22px;padding:12px 28px;margin:0 10px">No, seguir</button>' +
      '<button type="button" id="salirSi" style="font-size:22px;padding:12px 28px;margin:0 10px">Sí, salir</button></div>';
    d.body.appendChild(c);
    d.getElementById('salirNo').onclick = cerrarSalir;
    d.getElementById('salirSi').onclick = salir;
    d.getElementById('salirNo').focus();
  }

  /* ---------- Teclas ---------- */
  // En window: llega después de las teclas de cada página, así que lo que la página ya usó (defaultPrevented) no se toca.
  w.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;
    var t = e.target, tag = (t && t.tagName) || '', dir = direccion(e);
    if (dir) {
      if (tag === 'INPUT' && t.value && (dir === 'izquierda' || dir === 'derecha')) return; // mover el cursor del texto
      if (tag === 'SELECT' && (dir === 'arriba' || dir === 'abajo')) return;
      if (mover(dir)) e.preventDefault();
      return;
    }
    if (!esAtras(e) || (tag === 'INPUT' && e.keyCode === 8 && t.value)) return; // borrar una letra
    var texto = d.getElementById('filtro') || d.getElementById('busca');
    var que = queHacerAtras({
      app: app,
      salirAbierto: !!d.getElementById('salir'),
      capaHistorial: !!(w.history.state && w.history.state.capa),
      panel: !!d.querySelector('#menuCab.ver, #panelYt.ver, #panelBus.ver, #pie.ver'),
      busqueda: !!(texto && texto.value),
      subpagina: /\/(pelis|pesca)\/(index\.html)?$/.test(w.location.pathname)
    });
    if (que === 'nada') return;
    e.preventDefault();
    if (que === 'cerrarSalir') cerrarSalir();
    else if (que === 'historial') w.history.back();
    else if (que === 'panel') {
      if (d.querySelector('#panelYt.ver')) d.getElementById('ytCancelar').click();
      else if (d.querySelector('#panelBus.ver')) d.getElementById('busCerrar').click();
      else d.querySelector('#menuCab.ver, #pie.ver').className = '';
    } else if (que === 'busqueda') {
      var limpiar = d.getElementById('bLimpiar');
      if (limpiar) limpiar.click(); else { texto.value = ''; texto.dispatchEvent(new w.Event('input', { bubbles: true })); }
    } else if (que === 'inicio') w.location.href = '../';
    else preguntar();
  });
})(window);
