(() => {
  "use strict";

  // El acceso lo comprueba el servidor en cada petición. La clave llega en el enlace o QR del Centro de Herramientas
  // (#acceso=...), se guarda en este equipo y se quita de la barra de direcciones.
  const SERVIDOR = "https://masol-bombas.seguridadmasolcartagena.workers.dev";
  const CLAVE_KEY = "masol_bombas_acceso";
  const XLSX_URL = "https://cdn.jsdelivr.net/npm/@e965/xlsx@0.20.3/dist/xlsx.full.min.js";
  const XLSX_HUELLA = "sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT";
  const MOTIVOS = {
    acceso: "Este equipo no tiene acceso. Abre la aplicación con el enlace o QR del Centro de Herramientas.",
    datos: "El servidor ha rechazado los datos porque parecen incompletos. Pulsa actualizar antes de seguir.",
    tamano: "El archivo es demasiado grande.",
    tipo: "Tipo de archivo no admitido.",
    limite: "Se ha alcanzado el máximo de envíos. Inténtalo más tarde.",
  };
  // Restos de versiones anteriores: contraseña local y direcciones de los flujos.
  const CLAVES_ANTIGUAS = [
    "masol-pumps-auth-attempts-v1",
    "masol-pumps-auth-lock-v1",
    "gestor-bombas-sharepoint-flow-url",
    "gestor-bombas-config-save-flow-url",
    "gestor-bombas-config-load-flow-url",
    "gestor-bombas-predictive-chat-flow-url",
    "gestor-bombas-predictive-chat-flow-url-version",
    "gestor-bombas-documents-flow-url",
  ];

  const app = document.querySelector("#app");
  let claveMemoria = "";

  recogerClave();
  window.addEventListener("hashchange", () => {
    if (recogerClave()) window.location.reload();
  });
  try {
    CLAVES_ANTIGUAS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Sin almacenamiento local la aplicación funciona igualmente.
  }

  window.MASOL_BOMBAS = Object.freeze({ pedir, motivo });

  if (clave()) void iniciar();
  else pantallaSinAcceso();

  function recogerClave() {
    const encontrada = /[#&]acceso=([\w-]{20,100})/.exec(window.location.hash);
    if (!encontrada) return false;
    claveMemoria = encontrada[1];
    try {
      localStorage.setItem(CLAVE_KEY, claveMemoria);
    } catch {
      // Se usa solo durante esta visita.
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return true;
  }

  function clave() {
    if (claveMemoria) return claveMemoria;
    try {
      return localStorage.getItem(CLAVE_KEY) || "";
    } catch {
      return "";
    }
  }

  async function pedir(ruta, opciones = {}) {
    let response;
    try {
      response = await fetch(SERVIDOR + ruta, {
        ...opciones,
        headers: { "X-Acceso": clave() },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
    } catch (error) {
      if (error.name === "AbortError") throw error;
      throw new Error("No hay conexión con el servidor.");
    }
    if (response.status === 401) {
      claveMemoria = "";
      try {
        localStorage.removeItem(CLAVE_KEY);
      } catch {
        // Nada que borrar.
      }
      window.location.reload();
    }
    return response;
  }

  async function motivo(response) {
    try {
      const { error } = await response.json();
      if (MOTIVOS[error]) return MOTIVOS[error];
    } catch {
      // Respuesta sin detalle.
    }
    return `Inténtalo de nuevo en unos minutos (${response.status}).`;
  }

  async function iniciar() {
    try {
      await loadApplication();
    } catch (error) {
      pantalla("Sin conexión", "No se ha podido cargar la aplicación. Comprueba la cobertura e inténtalo de nuevo.", true);
      console.warn(error);
    }
  }

  function pantallaSinAcceso() {
    pantalla("Acceso necesario", MOTIVOS.acceso, false);
  }

  function pantalla(titulo, texto, reintentar) {
    app.innerHTML = `
      <main class="login-page">
        <section class="login-panel" aria-labelledby="loginTitle">
          <img class="login-logo" src="./assets/masol-cartagena-biofuel.png" alt="Masol Cartagena Biofuel" />
          <div class="login-heading">
            <p>Mantenimiento preventivo de las bombas de la planta</p>
            <h1 id="loginTitle">${escapeHtml(titulo)}</h1>
          </div>
          <p class="login-message">${escapeHtml(texto)}</p>
          ${reintentar ? '<button class="login-submit" type="button" id="reintentar">Reintentar</button>' : ""}
        </section>
      </main>
    `;
    document.querySelector("#reintentar")?.addEventListener("click", () => window.location.reload());
  }

  async function loadApplication() {
    app.innerHTML = '<div class="auth-loading" role="status">Cargando aplicación...</div>';

    await loadScript(XLSX_URL, "text/javascript", XLSX_HUELLA);
    await loadScript("./spanish-date-fix.js");
    await loadScript("./plant-notes-actions.js?v=20260825-record-actions-v2");
    await loadScript("./incident-actions.js?v=20260825-incident-actions-v3");
    await loadScript("./app.js?v=20261229-acceso-v1", "module");
    await loadScript("./pump-upload-only.js?v=20261229-acceso-v1", "module");

    installMaintenanceUiGuard();
  }

  function installMaintenanceUiGuard() {
    const removeMaintenanceUi = () => {
      document.querySelectorAll("#registerMaintenance").forEach((node) => node.remove());

      document.querySelectorAll(".history-section").forEach((section) => {
        const heading = section.querySelector(".section-heading h4");
        if (heading?.textContent?.trim().toLowerCase() === "mantenimientos") {
          section.remove();
        }
      });
    };

    removeMaintenanceUi();
    new MutationObserver(removeMaintenanceUi).observe(app, { childList: true, subtree: true });
  }

  function loadScript(src, type = "text/javascript", huella = "") {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.type = type;
      if (huella) {
        script.integrity = huella;
        script.crossOrigin = "anonymous";
      }
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener(
        "error",
        () => reject(new Error(`No se pudo cargar ${src}`)),
        { once: true },
      );
      document.body.append(script);
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
})();
