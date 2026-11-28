/* OrderFlow · prototipo. Sin dependencias. */
(function () {
  "use strict";
  var C = window.ORDERFLOW || {};
  var pagina = document.body.dataset.pagina;
  var VALIDOS = (C.participantes || []).filter(function (p) { return p !== "demo"; });

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
  function horaCorta(d) { return d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false }); }
  function etiqueta(p) { return /^\d+$/.test(p) ? "P" + p : p.charAt(0).toUpperCase() + p.slice(1); }
  function linkCliente(p) { return C.base_url + "p/" + p + "/"; }

  // Registro en Google Sheet (Apps Script). Solo si hay URL configurada y no es el link de demo.
  function registrar(p, evento, extra) {
    if (!C.sheet_url || VALIDOS.indexOf(p) < 0) return;
    var datos = {
      participante: p, evento: evento, horaCliente: new Date().toISOString(),
      pantalla: window.innerWidth + "x" + window.innerHeight, ua: navigator.userAgent
    };
    for (var k in extra || {}) datos[k] = extra[k];
    try {
      fetch(C.sheet_url, { method: "POST", mode: "no-cors", keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(datos) });
    } catch (e) { /* el registro nunca bloquea la tarea */ }
  }

  function mensaje(p) {
    // Formato de WhatsApp: *negrita*. Mismo contenido que el "after" de HW12, ordenado en líneas.
    var det = C.detalle.charAt(0).toUpperCase() + C.detalle.slice(1);
    return "Hola, soy " + C.pastelera + " de *" + C.negocio + "*. Te dejo tu pedido para revisarlo:\n\n" +
      "*Pedido #" + C.pedido_n + "*\n" +
      "• " + C.producto + " para " + C.porciones.split(" ")[0] + "\n" +
      "• Entrega: " + C.fecha + "\n" +
      "• " + det + "\n" +
      "*Total: " + C.total + "*\n\n" +
      linkCliente(p) + "\n\n¿Algo no calza? Respóndeme aquí.";
  }

  // Muestra el texto como lo ve WhatsApp: *texto* en negrita y el link subrayado.
  function pintarWa(el, txt) {
    el.textContent = "";
    txt.split(/(\*[^*\n]+\*|https?:\/\/\S+)/).forEach(function (t) {
      if (!t) return;
      var n;
      if (/^\*[^*]+\*$/.test(t)) { n = document.createElement("strong"); n.textContent = t.slice(1, -1); }
      else if (/^https?:/.test(t)) { n = document.createElement("span"); n.className = "wa-link"; n.textContent = t; }
      else n = document.createTextNode(t);
      el.appendChild(n);
    });
  }

  /* ---------- Pantallas 3 y 4: clienta ---------- */
  if (pagina === "cliente") {
    var p = document.body.dataset.p;
    var clave = "of_confirmado_" + p;
    var t0 = Date.now();
    var vPedido = document.getElementById("vista-pedido");
    var vOk = document.getElementById("vista-confirmado");
    var btn = document.getElementById("btn-confirmar");

    function mostrarConfirmado(iso) {
      vPedido.hidden = true; vOk.hidden = false;
      document.getElementById("hora-confirmado").textContent = "Confirmado · " + horaCorta(new Date(iso));
      window.scrollTo(0, 0);
    }
    var previo = p !== "demo" && leer(clave);
    if (previo) { mostrarConfirmado(previo); }
    registrar(p, "abrio", { ms: 0, yaConfirmado: previo ? "si" : "no" });

    btn.addEventListener("click", function () {
      btn.disabled = true;
      var ahora = new Date().toISOString();
      registrar(p, "confirmo", { ms: Date.now() - t0 });
      if (p !== "demo") guardar(clave, ahora);
      guardar("of_local_confirmo_" + p, ahora);
      mostrarConfirmado(ahora);
    });
  }

  /* ---------- Pantalla 1: Order Card ---------- */
  if (pagina === "pastelera") {
    var elegido = leer("of_participante") || "demo";
    var chips = document.querySelectorAll(".chip");
    var ayuda = document.getElementById("ayuda-p");
    var estado = document.getElementById("estado-envio");

    function pintar() {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.dataset.p === elegido)); });
      var url = linkCliente(elegido);
      ayuda.textContent = elegido === "demo" ? "Demo: este link no registra datos." :
        "Link de " + etiqueta(elegido) + ": " + url;
      pintarWa(document.getElementById("previa-texto"), mensaje(elegido));
      document.getElementById("previa-link").href = "../p/demo/index.html";
      document.getElementById("previa-dominio").textContent = url.replace(/^https?:\/\//, "").split("/")[0];
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () { elegido = c.dataset.p; guardar("of_participante", elegido); estado.textContent = ""; pintar(); });
    });
    pintar();

    document.getElementById("btn-enviar").addEventListener("click", function () {
      var ahora = new Date();
      registrar(elegido, "envio");
      guardar("of_local_envio_" + elegido, ahora.toISOString());
      estado.textContent = "Enviado a " + etiqueta(elegido) + " a las " + horaCorta(ahora) + ". Elige el chat en WhatsApp.";
      var destino = "https://wa.me/?text=" + encodeURIComponent(mensaje(elegido));
      setTimeout(function () { location.href = destino; }, 150);
    });
    document.getElementById("btn-copiar").addEventListener("click", function () {
      var txt = mensaje(elegido);
      var ok = function () { estado.textContent = "Mensaje copiado. Pégalo en el chat de la clienta."; };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, function () { estado.textContent = txt; });
      else estado.textContent = txt;
    });
  }

  /* ---------- Pantalla 5: Orders Table ---------- */
  if (pagina === "pedidos") {
    var tbody = document.getElementById("filas");
    var fuente = document.getElementById("fuente-datos");

    function filaPago(p) {
      var k = "of_pago_" + p, v = leer(k) || "pendiente";
      var td = document.createElement("td");
      var caja = document.createElement("div"); caja.className = "pago";
      var est = document.createElement("span");
      var b = document.createElement("button"); b.type = "button"; b.className = "enlace";
      var SIG = { pendiente: "dice", dice: "verificado", verificado: "pendiente" };
      function pintarPago() {
        if (v === "verificado") { est.className = "estado verif"; est.textContent = "Pago verificado ✓"; b.textContent = "Deshacer"; }
        else if (v === "dice") { est.className = "estado noverif"; est.textContent = "Cliente dice que pagó (no verificado)"; b.textContent = "Marcar como verificado"; }
        else { est.className = "estado"; est.textContent = "Pago pendiente"; b.textContent = "Cliente avisó que pagó"; }
      }
      b.addEventListener("click", function () { v = SIG[v]; guardar(k, v); pintarPago(); });
      pintarPago(); caja.appendChild(est); caja.appendChild(b); td.appendChild(caja);
      return td;
    }

    function pintar(eventos, origen) {
      tbody.textContent = "";
      VALIDOS.forEach(function (p) {
        var envio = null, conf = null;
        var mios = eventos.filter(function (ev) { return ev.participante === p; });
        mios.forEach(function (ev) {
          var t = new Date(ev.hora);
          if (ev.evento === "confirmo" && (!conf || t < conf)) conf = t;
        });
        // último envío anterior a la primera confirmación (igual que la hoja Resumen)
        mios.forEach(function (ev) {
          var t = new Date(ev.hora);
          if (ev.evento === "envio" && (!conf || t <= conf) && (!envio || t > envio)) envio = t;
        });
        var tr = document.createElement("tr");
        var td1 = document.createElement("td"); td1.innerHTML = "<strong></strong>"; td1.firstChild.textContent = "Clienta " + etiqueta(p);
        var td2 = document.createElement("td");
        td2.innerHTML = '<span class="pedido-linea"><span></span><small></small></span>';
        td2.querySelector("span span").textContent = C.producto + " · " + C.porciones;
        td2.querySelector("small").textContent = C.fecha + " · " + C.detalle + " · " + C.total;
        var td3 = document.createElement("td"); var pill = document.createElement("span");
        if (conf) { pill.className = "pill ok"; pill.textContent = "Confirmado · " + horaCorta(conf); }
        else if (envio) { pill.className = "pill enviado"; pill.textContent = "Enviado · " + horaCorta(envio); }
        else { pill.className = "pill borrador"; pill.textContent = "Sin enviar"; }
        td3.appendChild(pill);
        var td4 = document.createElement("td"); td4.className = "num";
        td4.textContent = conf && envio ? Math.round((conf - envio) / 1000) + " s" : "—";
        tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tr.appendChild(td4); tr.appendChild(filaPago(p));
        tbody.appendChild(tr);
      });
      fuente.textContent = origen;
    }

    function local() {
      var ev = [];
      VALIDOS.forEach(function (p) {
        var a = leer("of_local_envio_" + p), b = leer("of_local_confirmo_" + p);
        if (a) ev.push({ participante: p, evento: "envio", hora: a });
        if (b) ev.push({ participante: p, evento: "confirmo", hora: b });
      });
      return ev;
    }

    function cargar() {
      if (!C.sheet_url) { pintar(local(), "Sin registro conectado: se muestran solo los envíos y confirmaciones hechos en este navegador."); return; }
      fuente.textContent = "Cargando registro…";
      fetch(C.sheet_url + (C.sheet_url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now())
        .then(function (r) { return r.json(); })
        .then(function (d) { pintar(d.eventos || [], "Datos del registro (Google Sheet) · actualizado " + horaCorta(new Date()) + "."); })
        .catch(function () { pintar(local(), "No se pudo leer el registro. Se muestran los datos de este navegador."); });
    }
    document.getElementById("btn-actualizar").addEventListener("click", cargar);
    cargar();
    setInterval(cargar, 20000);
  }
})();

/* ---------- Versión 2 (concepto sin probar): pedir un cambio. No registra datos. ---------- */
(function () {
  if (document.body.dataset.pagina !== "v2") return;
  var $ = function (id) { return document.getElementById(id); };
  var vistas = ["vista-pedido", "vista-cambio", "vista-confirmado", "vista-enviado"];
  function ver(id) { vistas.forEach(function (v) { $(v).hidden = v !== id; }); window.scrollTo(0, 0); }
  $("btn-confirmar").addEventListener("click", function () { ver("vista-confirmado"); });
  $("btn-cambio").addEventListener("click", function () { ver("vista-cambio"); });
  $("btn-volver").addEventListener("click", function () { ver("vista-pedido"); });
  $("vista-cambio").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var campos = Array.prototype.map.call(document.querySelectorAll('input[name="campo"]:checked'), function (i) { return i.value; });
    var nota = $("nota-cambio").value.trim();
    if (!campos.length && !nota) { $("error-cambio").hidden = false; return; }
    $("error-cambio").hidden = true;
    $("resumen-cambio").textContent = (campos.length ? campos.join(", ") : "Cambio") + (nota ? ": " + nota : "");
    ver("vista-enviado");
  });
})();
