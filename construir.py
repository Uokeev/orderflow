#!/usr/bin/env python3
"""Genera el sitio estático del prototipo OrderFlow a partir de config.json.

Uso:  python3 construir.py            -> escribe la carpeta docs/ (la que publica GitHub Pages)
      python3 construir.py --preview  -> igual, pero sin registro en Google Sheet

Después de cambiar config.json (URL base, URL del Apps Script, nombres),
vuelve a ejecutar este script y sube los cambios de docs/.
"""
import html
import json
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
SALIDA = RAIZ / "docs"
ASSETS = RAIZ / "plantillas"

cfg = json.loads((RAIZ / "config.json").read_text(encoding="utf-8"))
PREVIEW = "--preview" in sys.argv
if PREVIEW:
    cfg["sheet_url"] = ""
BASE = cfg["base_url"].rstrip("/") + "/"
e = lambda s: html.escape(str(s), quote=True)

FUENTES = ""  # fuentes del sistema (San Francisco en iPhone, Roboto en Android), como una app real


def pagina(titulo, cuerpo, raiz, tipo, extra_head="", p=""):
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(titulo)}</title>
<meta name="robots" content="noindex, nofollow">
{extra_head}
{FUENTES}
<link rel="icon" href="{raiz}assets/icono.png">
<link rel="stylesheet" href="{raiz}assets/app.css">
</head>
<body data-pagina="{tipo}" data-p="{e(p)}">
{cuerpo}
<script src="{raiz}assets/config.js"></script>
<script src="{raiz}assets/app.js"></script>
</body>
</html>
"""


def clp(n):
    return "$" + f"{round(n):,}".replace(",", ".")


def precio_base():
    """Desglose del pedido de la prueba a partir del catálogo; debe dar el total fijado en HW12."""
    prod = next(x for x in cfg["catalogo"] if x["id"] == cfg["producto_id"])
    dis = next(x for x in cfg["disenos"] if x["id"] == cfg["diseno"])
    personas = int("".join(ch for ch in cfg["porciones"] if ch.isdigit()))
    base = prod["por_persona"] * personas
    total = base + dis["extra"]
    esperado = int("".join(ch for ch in cfg["total"] if ch.isdigit()))
    assert total == esperado, f"El catálogo da {total} y el escenario de prueba dice {esperado}"
    iva = total - round(total / (1 + cfg["iva"]))
    return dict(producto=prod["nombre"], personas=personas, base=base, diseno=dis["nombre"], extra=dis["extra"], total=total, iva=iva)


def resumen_pedido(raiz="../../"):
    d = precio_base()
    pct = round(cfg["iva"] * 100)
    return f"""<div class="recibo">
      <div class="item">
        <img class="mini" src="{raiz}assets/torta.svg" alt="" width="52" height="52">
        <div class="item-txt"><strong data-campo="producto">{e(d['producto'])}</strong><span data-campo="sub">{d['personas']} personas · {e(cfg['detalle'])}</span></div>
        <span class="precio" data-campo="base">{clp(d['base'])}</span>
      </div>
      <div class="fila"><span data-campo="diseno">{e(d['diseno'].split(' (')[0])}</span><span data-campo="extra">{clp(d['extra'])}</span></div>
      <div class="fila"><span>Entrega</span><span data-campo="fecha">{e(cfg['fecha'])}</span></div>
      <div class="fila total"><span>Total</span><span data-campo="total">{clp(d['total'])}</span></div>
      <p class="iva">IVA incluido ({pct}%): <span data-campo="iva">{clp(d['iva'])}</span></p>
    </div>"""


def iniciales():
    return e(cfg["pastelera"][:1].upper())


def logo():
    letras = "".join(w[0] for w in cfg["negocio"].split()[:2]).upper()
    return f'<span class="logo" aria-hidden="true">{e(letras)}</span>'


# ---------- Pantallas 3 y 4: página de la clienta (una por participante) ----------
def pagina_cliente(p):
    titulo_og = f"Confirmar pedido · {cfg['negocio']}"
    desc_og = f"{cfg['pastelera']} te envió tu pedido. Revísalo y confírmalo con un toque."
    url = f"{BASE}p/{p}/"
    head = f"""<meta name="description" content="{e(desc_og)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{e(cfg['negocio'])}">
<meta property="og:title" content="{e(titulo_og)}">
<meta property="og:description" content="{e(desc_og)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{e(BASE)}assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="es_CL">
<meta name="twitter:card" content="summary_large_image">"""
    cuerpo = f"""
<main class="cliente">
  <header class="perfil">
    <div class="banda" aria-hidden="true"></div>
    <div class="perfil-fila">
      {logo()}
      <div>
        <p class="neg-nombre">{e(cfg['negocio'])}</p>
        <p class="neg-rubro">{e(cfg['pastelera'])} · {e(cfg['rubro'])}</p>
      </div>
    </div>
  </header>

  <section id="vista-pedido" class="hoja">
    <div class="pedido-cab">
      <h1>Revisa tu pedido</h1>
      <p class="n-pedido"><span>Pedido #<span data-campo="n">{e(cfg['pedido_n'])}</span></span> <span class="chip-estado">Por confirmar</span></p>
    </div>
    {resumen_pedido()}
    <button id="btn-confirmar" class="btn-confirmar" type="button">Confirmar</button>
    <p class="nota">¿Algo no calza? Responde el mensaje de {e(cfg['pastelera'])} en WhatsApp.</p>
  </section>

  <section id="vista-confirmado" class="hoja confirmado" hidden>
    <div class="check" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M14 25l7 7 14-15" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h1>¡Pedido confirmado!</h1>
    <p class="sub">{e(cfg['pastelera'])} ya sabe que tu pedido está correcto.</p>
    <p class="n-pedido centro"><span>Pedido #<span data-campo="n">{e(cfg['pedido_n'])}</span></span></p>
    {resumen_pedido()}
    <p class="hora" id="hora-confirmado"></p>
    <div class="sigue">
      <p class="etiqueta">¿Qué sigue?</p>
      <p>{e(cfg['pastelera'])} te escribirá por WhatsApp para coordinar la entrega. Si necesitas cambiar algo, respóndele ahí mismo.</p>
    </div>
  </section>
  <p class="pie"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l5 2v4c0 3.5-2.2 6.4-5 7.5C5.2 13.4 3 10.5 3 7V3z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.6 8l1.7 1.7L10.6 6.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg> Pedidos de {e(cfg['negocio'])} con OrderFlow</p>
</main>"""
    return pagina(titulo_og, cuerpo, "../../", "cliente", head, p)


# ---------- Pantalla 1 (y 2 como vista previa): Order Card de la pastelera ----------
def pagina_pastelera():
    chips = "".join(
        f'<button type="button" class="chip" data-p="{e(p)}">{"P" + e(p) if p.isdigit() else e(p.capitalize())}</button>'
        for p in cfg["participantes"]
    )
    cuerpo = f"""
<main class="app">
  <nav class="barra">
    <span class="marca">OrderFlow</span>
    <a class="tab activa" href="index.html">Nuevo pedido</a>
    <a class="tab" href="pedidos.html">Pedidos</a>
  </nav>

  <section class="ficha" aria-labelledby="t-ficha">
    <div class="pedido-cab">
      <h1 id="t-ficha">Pedido #<span data-campo="n">{e(cfg['pedido_n'])}</span></h1>
      <p class="n-pedido">Listo para enviar <span class="chip-estado">Borrador</span></p>
    </div>
    {resumen_pedido("../")}
    <button id="btn-editar" class="btn-sec" type="button">Editar pedido</button>
    <form id="form-pedido" class="form-pedido" hidden>
      <label for="f-clienta">Clienta <small>(solo lo ves tú; no se envía ni se guarda en el registro)</small>
        <input id="f-clienta" type="text" maxlength="30" placeholder="Ej.: nombre o apodo"></label>
      <label for="f-producto">Torta
        <select id="f-producto"></select></label>
      <div class="dos">
        <label for="f-porciones">Personas
          <input id="f-porciones" type="number" min="4" max="200" inputmode="numeric" required></label>
        <label for="f-fecha">Entrega
          <input id="f-fecha" type="text" maxlength="30" placeholder="Ej.: sábado 11:00" required></label>
      </div>
      <label for="f-diseno">Diseño
        <select id="f-diseno"></select></label>
      <label for="f-detalle">Detalle
        <input id="f-detalle" type="text" maxlength="50" placeholder="Ej.: con nombre, sin nueces"></label>
      <p class="calculo" id="calculo" aria-live="polite"></p>
      <div class="dos">
        <button class="btn-principal chico" type="submit">Guardar</button>
        <button id="btn-restablecer" class="btn-sec" type="button">Restablecer</button>
      </div>
    </form>
    <div class="para-fila">
      <span class="para-lbl">Para</span>
      <strong id="para-nombre">Clienta</strong>
      <button id="btn-cambiar-clienta" class="enlace" type="button">Cambiar</button>
    </div>
    <button id="btn-enviar" class="btn-principal" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5 0-.9.2-3-.6-2.5-1-4.1-3.6-4.2-3.8-.1-.2-1-1.3-1-2.5s.6-1.8.9-2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.1.1.3 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z"/></svg>
      Enviar al cliente
    </button>
    <button id="btn-copiar" class="btn-sec" type="button">Copiar mensaje</button>
    <p class="ayuda" id="estado-envio" role="status"></p>
  </section>

  <section class="previa" id="previa" aria-labelledby="t-previa">
    <h2 class="sec-titulo" id="t-previa">Así le llega a la clienta</h2>
    <div class="wa">
      <div class="burbuja">
        <a class="tarjeta-link" id="previa-link" href="#" target="_blank" rel="noopener">
          <img src="../assets/og.png" alt="">
          <span class="tl-texto">
            <strong>Confirmar pedido · {e(cfg['negocio'])}</strong>
            <span>{e(cfg['pastelera'])} te envió tu pedido. Revísalo y confírmalo con un toque.</span>
            <small id="previa-dominio"></small>
          </span>
        </a>
        <p id="previa-texto"></p>
        <span class="hora-wa">11:02</span>
      </div>
    </div>
  </section>

  <details class="ajustes" id="ajustes">
    <summary>Ajustes</summary>
    <div class="para">
      <p class="etiqueta" id="t-part">Participante de la prueba</p>
      <div class="chips" role="group" aria-labelledby="t-part">{chips}</div>
      <p class="ayuda" id="ayuda-p"></p>
      <p class="ayuda">También puedes abrir esta página con <code>?p=3</code> al final para elegir el participante sin mostrar este panel.</p>
    </div>
  </details>
</main>"""
    return pagina(f"Nuevo pedido · {cfg['negocio']}", cuerpo, "../", "pastelera")


# ---------- Pantalla 5: Orders Table ----------
def pagina_pedidos():
    cuerpo = f"""
<main class="app ancho">
  <nav class="barra">
    <span class="marca">OrderFlow</span>
    <a class="tab" href="index.html">Nuevo pedido</a>
    <a class="tab activa" href="pedidos.html">Pedidos</a>
  </nav>
  <header class="cab-tabla">
    <div>
      <h1>Pedidos</h1>
      <p class="n-pedido">{e(cfg['negocio'])}</p>
    </div>
    <button id="btn-actualizar" class="btn-sec chico" type="button">Actualizar</button>
  </header>
  <p class="ayuda" id="fuente-datos" role="status"></p>
  <div class="tabla-envoltura">
    <table class="tabla">
      <thead><tr><th>Clienta</th><th>Pedido</th><th>Estado</th><th>Tiempo</th><th>Pago</th></tr></thead>
      <tbody id="filas"></tbody>
    </table>
  </div>
  <p class="ayuda">Tiempo: segundos entre "Enviar al cliente" y el toque en Confirmar, según el registro.</p>
</main>"""
    return pagina(f"Pedidos · {cfg['negocio']}", cuerpo, "../", "pedidos")


# ---------- Portada (para el equipo y la profesora) ----------
def pagina_portada():
    cuerpo = f"""
<main class="portada">
  <p class="n-pedido">MTN 422 · Prototipo del Board Decision Pack</p>
  <h1>OrderFlow</h1>
  <p class="lead">La pastelera envía la ficha del pedido desde su WhatsApp y la clienta lo confirma con un toque, sin app ni cuenta.</p>
  <ol class="journey">
    <li><a href="pastelera/index.html"><span>1</span><div><strong>Ficha del pedido</strong><small>Pastelera · botón "Enviar al cliente"</small></div></a></li>
    <li><a href="pastelera/index.html#previa"><span>2</span><div><strong>Mensaje en WhatsApp</strong><small>Clienta · saludo, pedido y link con vista previa</small></div></a></li>
    <li><a href="p/demo/index.html"><span>3</span><div><strong>Página del pedido</strong><small>Clienta · "Confirmar" visible sin scroll</small></div></a></li>
    <li><a href="p/demo/index.html"><span>4</span><div><strong>¡Pedido confirmado!</strong><small>Clienta · momento de valor</small></div></a></li>
    <li><a href="pastelera/pedidos.html"><span>5</span><div><strong>Tabla de pedidos</strong><small>Pastelera · "Confirmado · hh:mm" y estado de pago</small></div></a></li>
  </ol>
  <h2 class="sec-titulo">Siguiente iteración (sin probar)</h2>
  <ol class="journey"><li><a href="v2/index.html"><span>v2</span><div><strong>Pedir un cambio</strong><small>Clienta · elige qué cambiar y le escribe a la pastelera</small></div></a></li></ol>
  <p class="ayuda">El link de demostración (<code>p/demo/</code>) no registra datos. Los links de la prueba son <code>p/1/</code> a <code>p/6/</code>, con <code>p/7/</code> y <code>p/8/</code> de reserva y <code>p/piloto/</code> para el ensayo.</p>
  <p class="ayuda">Datos de ejemplo: pastelera "{e(cfg['pastelera'])} · {e(cfg['negocio'])}". Fuera del prototipo: resumen diario, stock y planes de precio.</p>
</main>"""
    return pagina("OrderFlow · Prototipo", cuerpo, "", "portada")


# ---------- Versión 2 (concepto, NO probado): pedir un cambio ----------
def pagina_v2():
    opciones = "".join(
        f'<label class="opcion"><input type="checkbox" name="campo" value="{e(v)}"><span>{e(v)}</span></label>'
        for v in ("Fecha u hora", "Sabor", "Tamaño o porciones", "Detalle o decoración", "Otro"))
    cuerpo = f"""
<main class="cliente">
  <p class="etiqueta-v2">Versión 2 · concepto sin probar</p>
  <header class="perfil">
    <div class="banda" aria-hidden="true"></div>
    <div class="perfil-fila">
      {logo()}
      <div>
        <p class="neg-nombre">{e(cfg['negocio'])}</p>
        <p class="neg-rubro">{e(cfg['pastelera'])} · {e(cfg['rubro'])}</p>
      </div>
    </div>
  </header>

  <section id="vista-pedido" class="hoja">
    <div class="pedido-cab">
      <h1>Revisa tu pedido</h1>
      <p class="n-pedido"><span>Pedido #<span data-campo="n">{e(cfg['pedido_n'])}</span></span> <span class="chip-estado">Por confirmar</span></p>
    </div>
    {resumen_pedido("../")}
    <button id="btn-confirmar" class="btn-confirmar" type="button">Confirmar</button>
    <button id="btn-cambio" class="btn-sec ancho" type="button">Pedir un cambio</button>
  </section>

  <form id="vista-cambio" class="hoja" hidden>
    <div>
      <p class="n-pedido">Pedido #<span data-campo="n">{e(cfg['pedido_n'])}</span></p>
      <h1>¿Qué quieres cambiar?</h1>
    </div>
    <fieldset class="opciones"><legend class="etiqueta">Elige una o más opciones</legend>{opciones}</fieldset>
    <label class="campo-texto" for="nota-cambio"><span class="etiqueta">Cuéntale a {e(cfg['pastelera'])} el cambio</span>
      <textarea id="nota-cambio" rows="3" placeholder="Ej.: ¿se puede para el domingo a las 12:00?"></textarea></label>
    <p class="error" id="error-cambio" role="alert" hidden>Elige qué quieres cambiar o escribe una nota.</p>
    <button class="btn-confirmar" type="submit">Enviar cambio a {e(cfg['pastelera'])}</button>
    <button id="btn-volver" class="btn-sec ancho" type="button">Volver al pedido</button>
  </form>

  <section id="vista-confirmado" class="hoja confirmado" hidden>
    <div class="check" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M14 25l7 7 14-15" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h1>¡Pedido confirmado!</h1>
    <p class="sub">{e(cfg['pastelera'])} ya sabe que tu pedido está correcto.</p>
    {resumen_pedido("../")}
  </section>

  <section id="vista-enviado" class="hoja confirmado" hidden>
    <div class="check aviso" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M10 24l28-12-8 26-6-10z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/></svg></div>
    <h1>Cambio enviado</h1>
    <p class="sub">{e(cfg['pastelera'])} revisará tu cambio y te enviará el pedido actualizado para confirmarlo.</p>
    <div class="sigue"><p class="etiqueta">Lo que pediste</p><p id="resumen-cambio"></p></div>
    <p class="nota">Tu pedido queda pendiente hasta que confirmes la versión nueva.</p>
  </section>
  <p class="pie">Pedidos de {e(cfg['negocio'])} con OrderFlow</p>
</main>"""
    return pagina(f"Pedir un cambio · {cfg['negocio']}", cuerpo, "../", "v2")


def construir():
    if SALIDA.exists():
        shutil.rmtree(SALIDA)
    (SALIDA / "assets").mkdir(parents=True)
    for f in ASSETS.iterdir():
        shutil.copy(f, SALIDA / "assets" / f.name)
    publico = {k: cfg[k] for k in ("base_url", "sheet_url", "pastelera", "negocio", "rubro", "pedido_n", "producto_id", "diseno", "iva", "catalogo", "disenos",
                                   "producto", "porciones", "fecha", "detalle", "total", "participantes")}
    publico["base_url"] = BASE
    (SALIDA / "assets" / "config.js").write_text(
        "window.ORDERFLOW = " + json.dumps(publico, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    (SALIDA / "index.html").write_text(pagina_portada(), encoding="utf-8")
    (SALIDA / "pastelera").mkdir()
    (SALIDA / "pastelera" / "index.html").write_text(pagina_pastelera(), encoding="utf-8")
    (SALIDA / "pastelera" / "pedidos.html").write_text(pagina_pedidos(), encoding="utf-8")
    for p in cfg["participantes"]:
        d = SALIDA / "p" / p
        d.mkdir(parents=True)
        (d / "index.html").write_text(pagina_cliente(p), encoding="utf-8")
    (SALIDA / "v2").mkdir()
    (SALIDA / "v2" / "index.html").write_text(pagina_v2(), encoding="utf-8")
    (SALIDA / ".nojekyll").write_text("", encoding="utf-8")
    if not (ASSETS / "og.png").exists() or "--og" in sys.argv:
        generar_og()  # imagen simple con Pillow; la incluida en plantillas/ se hizo a partir de torta.svg
    print(f"Listo: {SALIDA}  (base {BASE}, registro {'activado' if cfg['sheet_url'] else 'desactivado'})")


def generar_og():
    """Imagen 1200x630 de la tarjeta de vista previa. Requiere Pillow; si no está, se usa la incluida."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return

    def fuente(tam, negrita=False):
        for ruta in (
            "/usr/share/fonts/opentype/inter/Inter-Bold.otf" if negrita else "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if negrita else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/Library/Fonts/Arial.ttf", "C:/Windows/Fonts/arial.ttf",
        ):
            try:
                return ImageFont.truetype(ruta, tam)
            except OSError:
                continue
        return ImageFont.load_default()

    W, H = 1200, 630
    im = Image.new("RGB", (W, H), (248, 241, 244))
    d = ImageDraw.Draw(im)
    vino, tinta, suave = (128, 36, 74), (43, 27, 35), (115, 92, 103)
    # torta simple
    cx, base = 930, 470
    d.rounded_rectangle((cx - 170, base - 150, cx + 170, base), 28, fill=(92, 52, 40))
    d.rounded_rectangle((cx - 170, base - 150, cx + 170, base - 100), 28, fill=(245, 214, 226))
    for i in range(7):
        x = cx - 150 + i * 50
        d.ellipse((x - 18, base - 120, x + 18, base - 80), fill=(245, 214, 226))
    d.rounded_rectangle((cx - 210, base, cx + 210, base + 26), 13, fill=(222, 204, 212))
    d.rounded_rectangle((cx - 8, base - 230, cx + 8, base - 150), 6, fill=(240, 190, 90))
    d.ellipse((cx - 16, base - 270, cx + 16, base - 225), fill=(250, 160, 60))
    # textos
    d.text((80, 120), cfg["negocio"], font=fuente(44, True), fill=vino)
    d.text((80, 200), "Confirmar", font=fuente(96, True), fill=tinta)
    d.text((80, 305), "pedido", font=fuente(96, True), fill=tinta)
    d.text((80, 440), f"{cfg['producto']} · {cfg['fecha']}", font=fuente(34), fill=suave)
    d.rounded_rectangle((80, 500, 420, 570), 35, fill=vino)
    d.text((250, 535), "Confirmar", font=fuente(34, True), fill=(255, 255, 255), anchor="mm")
    im.save(SALIDA / "assets" / "og.png", optimize=True)
    ic = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    di = ImageDraw.Draw(ic)
    di.rounded_rectangle((0, 0, 63, 63), 16, fill=vino)
    di.text((32, 33), cfg["negocio"][:1].upper(), font=fuente(40, True), fill=(255, 255, 255), anchor="mm")
    ic.save(SALIDA / "assets" / "icono.png")


if __name__ == "__main__":
    construir()
