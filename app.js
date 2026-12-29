/*
 * Lógica del catálogo.
 * Las gorras (nombre, precio, oferta, foto y piezas) vienen del INVENTARIO: es la única fuente de verdad.
 * data/productos.json (panel /admin) da el número de WhatsApp, y sus gorras solo se usan de respaldo
 * si la API del inventario falla, tarda o responde sin gorras.
 * Las gorras agotadas (cantidad 0) no se muestran: la API ya no las manda y del respaldo se filtran aquí.
 */
(function () {
  const API_INVENTARIO = "https://gorras-inventario-alpha.vercel.app/api/catalogo";
  const ESPERA_API_MS = 6000;
  // Mismos valores que manda la API en "seccion" y que los id de las secciones en index.html.
  const SECCIONES = ["belicas", "new-era-cerradas", "new-era-ajustables"];
  const formatoMXN = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
  const precio = (n) => formatoMXN.format(n).replace("MX$", "$");

  let numeroLimpio = "";
  let PRODUCTOS = [];

  function enlaceWhatsApp(mensaje) {
    return "https://wa.me/52" + numeroLimpio + "?text=" + encodeURIComponent(mensaje);
  }

  function precioFinal(p) {
    return p.oferta && p.precioOferta > 0 ? p.precioOferta : p.precio;
  }

  /** Solo gorras con piezas: las agotadas no salen en el catálogo. */
  function conPiezas(lista) {
    return (Array.isArray(lista) ? lista : []).filter((p) => p && Number(p.cantidad) > 0);
  }

  function crearTarjeta(p) {
    const enOferta = p.oferta && p.precioOferta > 0;

    const art = document.createElement("article");
    art.className = "tarjeta";

    const fig = document.createElement("div");
    fig.className = "foto";
    const img = document.createElement("img");
    img.src = p.foto;
    img.alt = "Gorra " + p.nombre;
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 597;
    img.height = 800;
    fig.appendChild(img);
    if (enOferta) {
      const tag = document.createElement("span");
      tag.className = "badge";
      tag.textContent = "Oferta";
      fig.appendChild(tag);
    }
    art.appendChild(fig);

    const info = document.createElement("div");
    info.className = "info";

    const h3 = document.createElement("h3");
    h3.className = "modelo";
    h3.textContent = p.nombre;
    info.appendChild(h3);

    const precios = document.createElement("p");
    precios.className = "precios";
    if (enOferta) {
      const antes = document.createElement("s");
      antes.className = "precio-anterior";
      antes.textContent = precio(p.precio);
      precios.appendChild(antes);
    }
    const actual = document.createElement("span");
    actual.className = "precio";
    actual.textContent = precio(precioFinal(p)) + " MXN";
    precios.appendChild(actual);
    info.appendChild(precios);

    const stock = document.createElement("p");
    stock.className = "stock";
    stock.textContent = "Disponibles: " + p.cantidad;
    info.appendChild(stock);

    const mensaje =
      "Hola, quiero más información sobre la gorra " + p.nombre +
      " con precio de " + precio(precioFinal(p));

    const a = document.createElement("a");
    a.className = "btn btn-pedir";
    a.href = enlaceWhatsApp(mensaje);
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Pedir";
    info.appendChild(a);

    art.appendChild(info);
    return art;
  }

  /** Sin sección o con una desconocida va a Bélicas: ninguna gorra se queda sin mostrar. */
  function seccionDe(p) {
    return SECCIONES.includes(p.seccion) ? p.seccion : "belicas";
  }

  // El ORDEN lo manda la API del inventario (las más nuevas primero en cada sección).
  // Aquí solo se reparten por sección: NO se vuelve a ordenar.
  function render() {
    const ofertas = PRODUCTOS.filter((p) => p.oferta && p.precioOferta > 0);
    const contOfertas = document.getElementById("ofertas");

    if (ofertas.length) {
      document.getElementById("seccion-ofertas").hidden = false;
      ofertas.forEach((p) => contOfertas.appendChild(crearTarjeta(p)));
    }

    SECCIONES.forEach((id) => {
      const gorras = PRODUCTOS.filter((p) => seccionDe(p) === id);
      if (!gorras.length) return; // la sección vacía y su botón se quedan ocultos
      const seccion = document.getElementById(id);
      const grid = seccion.querySelector(".grid");
      gorras.forEach((p) => grid.appendChild(crearTarjeta(p)));
      seccion.hidden = false;
      const enlace = document.querySelector('.barra-enlace[href="#' + id + '"]');
      enlace.querySelector(".barra-conteo").textContent = gorras.length;
      enlace.hidden = false;
      document.getElementById("barra").hidden = false;
    });

    // Las gorras llegan después de abrir la página: si el enlace traía #seccion, se baja hasta ella ahora.
    const destino = SECCIONES.includes(location.hash.slice(1)) && document.getElementById(location.hash.slice(1));
    if (destino && !destino.hidden) destino.scrollIntoView();
  }

  // ---- Aviso flotante ----
  let temporizador;
  function aviso(texto) {
    const el = document.getElementById("aviso");
    el.textContent = texto;
    el.classList.add("visible");
    clearTimeout(temporizador);
    temporizador = setTimeout(() => el.classList.remove("visible"), 2500);
  }

  // ---- Compartir ----
  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch (e) {
      const t = document.createElement("textarea");
      t.value = texto;
      t.setAttribute("readonly", "");
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) {}
      document.body.removeChild(t);
      return ok;
    }
  }

  async function compartir() {
    const url = location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({
          title: "FOR THE CLOUT · Catálogo de gorras",
          text: "Checa el catálogo de gorras FOR THE CLOUT",
          url
        });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return; // el usuario canceló
      }
    }
    aviso((await copiar(url)) ? "Enlace copiado" : "No se pudo copiar el enlace");
  }

  // ---- Pie de página ----
  function pie() {
    const a = document.getElementById("pie-whatsapp");
    const n = numeroLimpio;
    a.textContent = "+52 " + n.slice(0, 3) + " " + n.slice(3, 6) + " " + n.slice(6);
    a.href = enlaceWhatsApp("Hola, vi el catálogo de FOR THE CLOUT");
    document.getElementById("anio").textContent = new Date().getFullYear();
  }

  document.getElementById("compartir").addEventListener("click", compartir);

  /** Gorras del inventario; null si la API falla, tarda más de ESPERA_API_MS o no trae gorras. */
  function leerInventario() {
    const control = typeof AbortController === "function" ? new AbortController() : null;
    const reloj = control ? setTimeout(() => control.abort(), ESPERA_API_MS) : null;
    return fetch(API_INVENTARIO, control ? { signal: control.signal } : {})
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const lista = d ? conPiezas(d.productos) : [];
        return lista.length > 0 ? lista : null;
      })
      .catch(() => null)
      .finally(() => { if (reloj) clearTimeout(reloj); });
  }

  const json = fetch("data/productos.json", { cache: "no-cache" })
    .then((r) => r.json())
    .catch(() => ({}));

  Promise.all([json, leerInventario()]).then(([datos, inventario]) => {
    numeroLimpio = String(datos.whatsapp || "").replace(/\D/g, "").slice(-10);
    PRODUCTOS = inventario || conPiezas(datos.productos);
    render();
    pie();
  });
})();
