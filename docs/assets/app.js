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

  /* ----- Pedido: el de la prueba (config.json) o el que la pastelera edite para cada participante ----- */
  function clp(n) { return "$" + Math.round(n).toLocaleString("es-CL"); }
  function numero(txt) { return parseInt(String(txt).replace(/\D/g, ""), 10) || 0; }
  function buscar(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return lista[0]; }
  // Agrega al pedido los nombres y montos que salen del catálogo (precios con IVA incluido).
  function calcular(o) {
    var prod = buscar(C.catalogo, o.pid), dis = buscar(C.disenos, o.diseno);
    o.pid = prod.id; o.diseno = dis.id;
    o.producto = prod.nombre; o.disenoNombre = dis.nombre;
    o.base = prod.por_persona * o.personas; o.extra = dis.extra;
    o.total = o.base + o.extra;
    o.iva = o.total - Math.round(o.total / (1 + C.iva));
    return o;
  }
  function pedidoBase() {
    return calcular({ pid: C.producto_id, personas: numero(C.porciones), diseno: C.diseno, fecha: C.fecha,
      detalle: C.detalle, n: C.pedido_n, clienta: "" });
  }
  function nPara(p) {
    var i = VALIDOS.indexOf(p);
    return i < 0 ? C.pedido_n : String(numero(C.pedido_n) + i).padStart(C.pedido_n.length, "0");
  }
  function pedidoDe(p) {
    var base = pedidoBase(), guardado = null;
    try { guardado = JSON.parse(leer("of_pedido_" + p) || "null"); } catch (e) { guardado = null; }
    if (!guardado) return base;
    ["pid", "personas", "diseno", "fecha", "detalle", "n", "clienta"].forEach(function (k) {
      if (guardado[k] !== undefined) base[k] = guardado[k];
    });
    return calcular(base);
  }
  function esBase(o) {
    var b = pedidoBase();
    return o.pid === b.pid && +o.personas === b.personas && o.diseno === b.diseno && o.fecha === b.fecha &&
      o.detalle === b.detalle && o.n === b.n;
  }
  function capital(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  // El pedido viaja en el link (sin nombre de la clienta). Si es el de la prueba, el link queda limpio.
  function codificar(o) {
    var limpio = function (t) { return String(t).replace(/\|/g, "/"); };
    var txt = [o.pid, +o.personas, o.diseno, o.fecha, o.detalle, o.n].map(limpio).join("|");
    return btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodificar(txt) {
    try {
      var a = decodeURIComponent(escape(atob(txt.replace(/-/g, "+").replace(/_/g, "/")))).split("|");
      if (a.length < 6) return null;
      return calcular({ pid: a[0], personas: Math.min(200, Math.max(1, numero(a[1]))), diseno: a[2],
        fecha: a[3].slice(0, 30), detalle: a[4].slice(0, 50), n: a[5].slice(0, 8) });
    } catch (e) { return null; }
  }
  function linkPedido(p, o) { return linkCliente(p) + (esBase(o) ? "" : "?o=" + codificar(o)); }
  function pintarPedido(o) {
    var vals = { producto: o.producto, sub: o.personas + " personas" + (o.detalle ? " · " + o.detalle : ""),
      base: clp(o.base), diseno: o.disenoNombre.split(" (")[0], extra: o.extra ? clp(o.extra) : "Sin costo",
      total: clp(o.total), iva: clp(o.iva), fecha: o.fecha, n: o.n };
    document.querySelectorAll("[data-campo]").forEach(function (el) {
      var v = vals[el.dataset.campo]; if (v !== undefined) el.textContent = v;
    });
  }

  function mensaje(p, o) {
    // Formato de WhatsApp: *negrita*. Mismo contenido que el "after" de HW12, ordenado en líneas.
    o = o || pedidoDe(p);
    return "Hola, soy " + C.pastelera + " de *" + C.negocio + "*. Te dejo tu pedido para revisarlo:\n\n" +
      "*Pedido #" + o.n + "*\n" +
      "• " + o.producto + " para " + o.personas + "\n" +
      "• Entrega: " + o.fecha + "\n" +
      (o.detalle ? "• " + capital(o.detalle) + "\n" : "") +
      "*Total: " + clp(o.total) + "* (IVA incluido)\n\n" +
      "Ingresa a este link para aceptar el pedido:\n" + linkPedido(p, o) + "\n\n¿Algo no calza? Respóndeme aquí.";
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
    var q = /[?&]o=([^&#]+)/.exec(location.search);
    var desdeLink = q && decodificar(q[1]);
    if (desdeLink) pintarPedido(desdeLink);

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

  /* ---------- Pantalla 1: Order Card (editable) ---------- */
  if (pagina === "pastelera") {
    var qp = /[?&]p=([^&#]+)/.exec(location.search);
    var elegido = (qp && (C.participantes || []).indexOf(decodeURIComponent(qp[1])) >= 0) ? decodeURIComponent(qp[1]) : (leer("of_participante") || "demo");
    if (qp) guardar("of_participante", elegido);
    var chips = document.querySelectorAll(".chip");
    var ayuda = document.getElementById("ayuda-p");
    var estado = document.getElementById("estado-envio");
    var form = document.getElementById("form-pedido");
    var btnEditar = document.getElementById("btn-editar");
    var f = function (id) { return document.getElementById("f-" + id); };

    C.catalogo.forEach(function (x) { f("producto").add(new Option(x.nombre + " (" + clp(x.por_persona) + "/persona)", x.id)); });
    C.disenos.forEach(function (x) { f("diseno").add(new Option(x.nombre.split(" (")[0] + (x.extra ? " (+" + clp(x.extra) + ")" : ""), x.id)); });
    function leerForm() {
      return calcular({ clienta: f("clienta").value.trim(), pid: f("producto").value,
        personas: Math.min(200, Math.max(1, numero(f("porciones").value) || numero(C.porciones))),
        diseno: f("diseno").value, fecha: f("fecha").value.trim() || C.fecha, detalle: f("detalle").value.trim(), n: C.pedido_n });
    }
    function mostrarCalculo() {
      var o = leerForm();
      document.getElementById("calculo").textContent = o.personas + " × " + clp(buscar(C.catalogo, o.pid).por_persona) +
        " = " + clp(o.base) + (o.extra ? " + diseño " + clp(o.extra) : "") + " → Total " + clp(o.total) + " (IVA " + clp(o.iva) + ")";
    }
    function llenarForm(o) {
      f("clienta").value = o.clienta || ""; f("producto").value = o.pid; f("porciones").value = o.personas;
      f("diseno").value = o.diseno; f("fecha").value = o.fecha; f("detalle").value = o.detalle;
      mostrarCalculo();
    }
    ["producto", "porciones", "diseno"].forEach(function (id) { f(id).addEventListener("input", mostrarCalculo); f(id).addEventListener("change", mostrarCalculo); });
    function pintar() {
      var o = pedidoDe(elegido);
      chips.forEach(function (c) {
        c.setAttribute("aria-pressed", String(c.dataset.p === elegido));
        var nom = pedidoDe(c.dataset.p).clienta;
        c.textContent = etiqueta(c.dataset.p) + (nom ? " · " + nom : "");
      });
      pintarPedido(o);
      document.getElementById("para-nombre").textContent = o.clienta || "Clienta";
      var url = linkPedido(elegido, o);
      ayuda.textContent = "Seleccionado: " + etiqueta(elegido) + (elegido === "demo" ? " (no registra datos)" : "") +
        ". " + (esBase(o) ? "Pedido de la prueba." : "Pedido editado.");
      pintarWa(document.getElementById("previa-texto"), mensaje(elegido, o));
      document.getElementById("previa-link").href = "../p/demo/index.html" + (esBase(o) ? "" : "?o=" + codificar(o));
      document.getElementById("previa-dominio").textContent = url.replace(/^https?:\/\//, "").split("/")[0];
      if (!form.hidden) llenarForm(o);
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () { elegido = c.dataset.p; guardar("of_participante", elegido); estado.textContent = ""; pintar(); });
    });
    document.getElementById("btn-cambiar-clienta").addEventListener("click", function () {
      if (form.hidden) btnEditar.click(); else f("clienta").focus();
    });
    btnEditar.addEventListener("click", function () {
      form.hidden = !form.hidden;
      btnEditar.textContent = form.hidden ? "Editar pedido" : "Cerrar edición";
      if (!form.hidden) { llenarForm(pedidoDe(elegido)); f("clienta").focus(); }
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var o = leerForm();
      var b = pedidoBase();
      var cambia = o.pid !== b.pid || o.personas !== b.personas || o.diseno !== b.diseno || o.fecha !== b.fecha || o.detalle !== b.detalle;
      if (cambia) o.n = nPara(elegido);
      guardar("of_pedido_" + elegido, JSON.stringify(o));
      form.hidden = true; btnEditar.textContent = "Editar pedido";
      estado.textContent = "Pedido guardado.";
      pintar();
    });
    document.getElementById("btn-restablecer").addEventListener("click", function () {
      var nom = f("clienta").value.trim();
      guardar("of_pedido_" + elegido, JSON.stringify({ clienta: nom }));
      estado.textContent = "Se restableció el pedido de la prueba.";
      llenarForm(pedidoDe(elegido)); pintar();
    });
    pintar();

    document.getElementById("btn-enviar").addEventListener("click", function () {
      var ahora = new Date(), o = pedidoDe(elegido);
      registrar(elegido, "envio", { pedidoEditado: esBase(o) ? "no" : "si" });
      guardar("of_local_envio_" + elegido, ahora.toISOString());
      estado.textContent = "Enviado a " + (o.clienta || "la clienta") + " a las " + horaCorta(ahora) + ". Elige el chat en WhatsApp.";
      var destino = "https://wa.me/?text=" + encodeURIComponent(mensaje(elegido, o));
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
        var td1 = document.createElement("td"); td1.innerHTML = "<strong></strong>"; var ped = pedidoDe(p); td1.firstChild.textContent = ped.clienta || "Clienta";
        td1.title = "Participante " + etiqueta(p);
        var sm = document.createElement("small"); sm.className = "sub-p"; sm.textContent = "Pedido #" + ped.n; td1.appendChild(sm);
        var td2 = document.createElement("td");
        td2.innerHTML = '<span class="pedido-linea"><span></span><small></small></span>';
        td2.querySelector("span span").textContent = ped.producto + " · " + ped.personas + " personas · " + ped.disenoNombre.split(" (")[0];
        td2.querySelector("small").textContent = ped.fecha + (ped.detalle ? " · " + ped.detalle : "") + " · " + clp(ped.total);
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
