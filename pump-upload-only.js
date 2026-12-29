const MAX_FILE_SIZE = 20 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 120000;
const ACCEPTED_EXTENSIONS = new Set([
  "pdf", "docx", "xlsx", "pptx",
  "txt", "csv", "png", "jpg", "jpeg", "webp",
]);
let busy = false;
let mountScheduled = false;
let message = "";
let messageIsError = false;

window.PumpDocuments = Object.freeze({
  getAgentContext: () => [],
  refresh: refreshUploadSection,
});

scheduleMount();
new MutationObserver(scheduleMount).observe(document.querySelector("#app"), {
  childList: true,
  subtree: true,
});

function scheduleMount() {
  if (mountScheduled) return;
  mountScheduled = true;
  window.requestAnimationFrame(() => {
    mountScheduled = false;
    mountUploadSection();
  });
}

function mountUploadSection() {
  const main = document.querySelector(".main");
  const workspace = main?.querySelector(".workspace");
  if (!main || !workspace) return;

  let section = main.querySelector("#pumpDocumentsSection");
  if (section) return;
  section = document.createElement("section");
  section.id = "pumpDocumentsSection";
  section.className = "pump-documents-section global-documents-panel";
  main.insertBefore(section, workspace);
  render(section);
}

function refreshUploadSection() {
  const section = document.querySelector("#pumpDocumentsSection");
  if (section) render(section);
  else scheduleMount();
}

function render(section) {
  section.innerHTML = `
    <div class="section-heading pump-documents-heading">
      <div>
        <h4>Subir documentación</h4>
        <span>Los archivos se guardan en la carpeta documental de SharePoint y quedan disponibles para la integración con el asistente.</span>
      </div>
      <div class="pump-document-actions">
        <button class="button button-small" type="button" data-upload-action="choose-file" ${busy ? "disabled" : ""}>Seleccionar archivo</button>
        <input id="pumpDocumentFile" type="file" accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp" hidden />
      </div>
    </div>
    <p class="pump-documents-message ${messageIsError ? "error" : ""}" aria-live="polite">${escapeHtml(message)}</p>
  `;

  section.querySelector("[data-upload-action='choose-file']")?.addEventListener("click", () => {
    section.querySelector("#pumpDocumentFile")?.click();
  });
  section.querySelector("#pumpDocumentFile")?.addEventListener("change", (event) => {
    void uploadDocument(event, section);
  });
}

async function uploadDocument(event, section) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file || busy) return;

  const validationError = validateFile(file);
  if (validationError) {
    message = validationError;
    messageIsError = true;
    render(section);
    return;
  }

  busy = true;
  message = `Subiendo ${file.name}...`;
  messageIsError = false;
  render(section);

  try {
    await uploadToServer(file);
    message = `${file.name} se ha guardado correctamente en SharePoint.`;
    messageIsError = false;
  } catch (error) {
    message = error.message || "No se pudo subir el documento.";
    messageIsError = true;
  } finally {
    busy = false;
    render(section);
  }
}

async function uploadToServer(file) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await window.MASOL_BOMBAS.pedir(`/documento?nombre=${encodeURIComponent(sanitizeFileName(file.name))}`, {
      method: "POST",
      body: file.slice(0, file.size, "application/octet-stream"),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(await window.MASOL_BOMBAS.motivo(response));
  } catch (error) {
    if (error.name === "AbortError") throw new Error("La subida ha superado el tiempo de espera.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function validateFile(file) {
  const extension = fileExtension(file.name);
  if (!ACCEPTED_EXTENSIONS.has(extension)) return "Tipo de archivo no admitido. Usa PDF, Word, Excel o PowerPoint actuales (.docx, .xlsx, .pptx), texto o imagen.";
  if (file.size <= 0) return "El archivo está vacío.";
  if (file.size > MAX_FILE_SIZE) return "El archivo supera el límite de 20 MB.";
  return "";
}

function sanitizeFileName(value) {
  return String(value || "documento")
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .slice(0, 180) || "documento";
}

function fileExtension(value) {
  return String(value || "").toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
