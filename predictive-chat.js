// Acceso al agente "Analista de Vibraciones" de Microsoft Copilot.
// La app no envia datos a ninguna IA: cada persona entra en Copilot con su cuenta de Masol.
const AGENT_URL = "https://copilot.cloud.microsoft/chat/agent/T_396ebadc-6042-01d7-b658-a3bef4ddd1ee.27688b63-7ae4-4a14-9581-58e79e2a6cc6.gpt.4e5c94e9-a2bb-4209-9b6f-9fc8bfb74c2e";
const OLD_CHAT_KEYS = ["history", "conversation-id", "geometry"].map((key) => `gestor-bombas-predictive-chat-${key}`);

export function mountPredictiveChat() {
  if (document.getElementById("predictiveChatRoot")) return;
  clearOldChat();

  const root = document.createElement("div");
  root.id = "predictiveChatRoot";
  root.innerHTML = `
    <button class="predictive-chat-launcher" type="button" aria-label="Analizar con Copilot" aria-expanded="false" title="Analizar con Copilot">IA</button>
    <section class="predictive-chat-panel" aria-label="Analizar con Copilot" style="inset:auto 20px 88px auto;width:min(380px,calc(100vw - 40px));height:auto;min-width:0;min-height:0;resize:none" hidden>
      <header class="predictive-chat-header" style="cursor:default;touch-action:auto">
        <div><strong>Analista de Vibraciones</strong><span>Agente de Microsoft Copilot</span></div>
        <div class="predictive-chat-header-actions"><button type="button" data-chat-action="close" aria-label="Cerrar">×</button></div>
      </header>
      <div style="padding:16px;font-size:14px;line-height:1.5;overflow-y:auto">
        <ol style="margin:0 0 16px;padding-left:20px">
          <li>Abre el agente y entra con tu cuenta de Masol.</li>
          <li>Pulsa +, elige «Adjuntar archivos en la nube» y selecciona Historico_Bombas_Fluke.xlsx.</li>
          <li>Escribe tu pregunta, por ejemplo: «Diagnostica la bomba 800P5».</li>
        </ol>
        <a href="${AGENT_URL}" target="_blank" rel="noopener noreferrer" style="display:block;padding:12px;border-radius:6px;background:#173b38;color:#fff;text-align:center;text-decoration:none;font-weight:750">Abrir el agente en Copilot</a>
        <p style="margin:12px 0 0;font-size:12px;color:#55686a">Si Copilot no te deja abrir el agente, pide acceso a Francisco Bañó.</p>
      </div>
    </section>
  `;
  document.body.append(root);

  const panel = root.querySelector(".predictive-chat-panel");
  const launcher = root.querySelector(".predictive-chat-launcher");
  const show = (open) => {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
  };
  launcher.addEventListener("click", () => show(panel.hidden));
  root.querySelector("[data-chat-action='close']").addEventListener("click", () => { show(false); launcher.focus(); });
  root.addEventListener("keydown", (event) => { if (event.key === "Escape") { show(false); launcher.focus(); } });
}

// Borra del navegador las conversaciones del asistente anterior.
function clearOldChat() {
  for (const store of ["localStorage", "sessionStorage"]) {
    try { OLD_CHAT_KEYS.forEach((key) => window[store].removeItem(key)); } catch { /* sin almacenamiento */ }
  }
}
