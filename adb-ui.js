(() => {
  const ip = document.getElementById("adb-ip"),
    connect = document.getElementById("adb-connect"),
    remove = document.getElementById("adb-remove"),
    log = document.getElementById("adb-log"),
    status = document.getElementById("adb-status");
  const avisos = Swal.mixin({
    showClass: { popup: "mundo-fade-in" },
    hideClass: { popup: "mundo-fade-out" },
  });
  function showToast(message, icon = "error") {
    void avisos.fire({
      toast: true,
      customClass: { popup: "mundo-popup mundo-toast mundo-" + icon },
      position: "top-end",
      icon,
      titleText: message,
      background: "#142234",
      color: "#eff5fa",
      iconColor: icon === "success" ? "#60dbc2" : "#ff968c",
      showConfirmButton: false,
      showCloseButton: true,
      closeButtonAriaLabel: "Cerrar aviso",
      timer: 6000,
      timerProgressBar: true,
      didOpen(toast) {
        toast.addEventListener("mouseenter", Swal.stopTimer);
        toast.addEventListener("mouseleave", Swal.resumeTimer);
      },
    });
  }
  const copyLog = document.getElementById("adb-copy");
  const clearLog = document.getElementById("adb-clear");
  const emptyLog = log.querySelector(".terminal-empty");
  copyLog.addEventListener("click", async () => {
    const lines = Array.from(
      log.querySelectorAll(".log-line"),
      (row) =>
        row.firstElementChild.textContent +
        "  " +
        row.lastElementChild.textContent,
    );
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("Registro copiado.", "success");
    } catch {
      showToast(
        "No se pudo copiar. Revisa el permiso del portapapeles del navegador.",
      );
    }
  });
  clearLog.addEventListener("click", () => {
    log.replaceChildren(emptyLog);
    copyLog.disabled = clearLog.disabled = true;
    log.focus();
  });
  let connectedIp = "";
  if (location.protocol === "file:") {
    const message =
      "Para conectar por ADB, abre Mundo Decoder desde el acceso directo del escritorio.";
    status.textContent = message;
    connect.addEventListener("click", () => {
      write(message, "error");
      showToast(message);
    });
    return;
  }

  function write(message, kind = "info") {
    const labels = {
      info: "INFO",
      command: "COMANDO",
      success: "ÉXITO",
      error: "ERROR",
    };
    const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 8;
    log.querySelector(".terminal-empty")?.remove();
    const row = document.createElement("div");
    row.className = "log-line log-" + kind;
    const label = document.createElement("strong");
    label.textContent = labels[kind] || labels.info;
    const content = document.createElement("span");
    content.textContent = message;
    row.append(label, content);
    log.append(row);
    copyLog.disabled = clearLog.disabled = false;
    if (follow) log.scrollTop = log.scrollHeight;
  }
  ip.addEventListener("input", () => {
    connectedIp = "";
    remove.disabled = true;
    status.textContent = "Sin conectar";
  });
  function setLoading(button, active, message) {
    let loader = button.querySelector(".loader");
    if (!loader) {
      loader = document.createElement("span");
      loader.className = "loader";
      loader.setAttribute("aria-hidden", "true");
      button.prepend(loader);
    }
    const label = button.querySelector("strong");
    if (active) {
      button.dataset.originalLabel = label.textContent;
      label.textContent = message;
      button.setAttribute("aria-busy", "true");
    } else {
      label.textContent = button.dataset.originalLabel;
      button.removeAttribute("aria-busy");
    }
    button.classList.toggle("is-loading", active);
  }
  async function request(endpoint) {
    const activeButton = endpoint === "/api/connect" ? connect : remove;
    setLoading(
      activeButton,
      true,
      endpoint === "/api/connect" ? "Conectando…" : "Eliminando apps…",
    );
    connect.disabled = true;
    remove.disabled = true;
    ip.disabled = true;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: ip.value.trim() }),
      });
      if (!response.ok) throw new Error(await response.text());
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let pending = "",
        ok = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += value;
        const lines = pending.split("\n");
        pending = lines.pop();
        for (const line of lines)
          if (line) {
            const item = JSON.parse(line);
            write(
              item.message,
              item.kind || (item.ok === false ? "error" : "info"),
            );
            if (item.ok === false) showToast(item.message);
            if (typeof item.ok === "boolean") ok = item.ok;
          }
      }
      return ok;
    } catch (error) {
      write(error.message, "error");
      showToast(
        error instanceof TypeError
          ? "No se pudo comunicar con el servidor local."
          : error.message,
      );
      return false;
    } finally {
      setLoading(activeButton, false);
      connect.disabled = false;
      ip.disabled = false;
    }
  }
  connect.addEventListener("click", async () => {
    const address = ip.value.trim();
    connectedIp = "";
    const validIp =
      /^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(address) &&
      address.split(".").every((part) => Number(part) <= 255);
    if (!validIp) {
      remove.disabled = true;
      status.textContent = "Sin conectar";
      showToast(
        address
          ? "Ingresa una dirección IPv4 válida."
          : "Ingresa la IP del dispositivo.",
      );
      ip.focus();
      return;
    }
    write("Solicitando conexión a " + address + "...");
    status.textContent = "Conectando...";
    const ok = await request("/api/connect");
    if (ok && address === ip.value.trim()) {
      connectedIp = address;
      showToast("Conectado a " + address, "success");
    }
    status.textContent = connectedIp
      ? "Conectado a " + address
      : "Sin conectar";
    remove.disabled = !connectedIp;
  });
  remove.addEventListener("click", async () => {
    const address = connectedIp;
    if (!address || address !== ip.value.trim()) return;
    const result = await avisos.fire({
      icon: "warning",
      iconColor: "#ffb9ae",
      customClass: { popup: "mundo-popup mundo-confirm" },
      buttonsStyling: false,
      reverseButtons: true,
      title: "¿Eliminar apps de Mundo?",
      text: "Se eliminarán las apps Mundo del dispositivo " + address + ".",
      confirmButtonText: "Eliminar apps",
      cancelButtonText: "Cancelar",
      showCancelButton: true,
      focusCancel: true,
      background: "#142234",
      color: "#eff5fa",
    });
    if (
      !result.isConfirmed ||
      address !== connectedIp ||
      address !== ip.value.trim()
    )
      return;
    const completed = await request("/api/remove");
    remove.disabled = !connectedIp;
    if (completed && connectedIp === address && ip.value.trim() === address) {
      await offerReboot(address);
    }
  });
  async function offerReboot(address) {
    const result = await avisos.fire({
      icon: "success",
      iconColor: "#79e2cb",
      title: "Eliminación completada",
      text: "Las aplicaciones ya no están instaladas para el usuario principal. ¿Deseas reiniciar el dispositivo ahora?",
      showCancelButton: true,
      confirmButtonText: "Reiniciar ahora",
      cancelButtonText: "Más tarde",
      focusCancel: true,
      customClass: { popup: "mundo-popup mundo-confirm" },
      buttonsStyling: false,
      reverseButtons: true,
      background: "#142234", color: "#eff5fa"
    });
    if (!result.isConfirmed || connectedIp !== address || ip.value.trim() !== address) return;
    connect.disabled = true;
    remove.disabled = true;
    ip.disabled = true;
    const response = await fetch("/api/reboot", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({ip: address})
    }).then(async response => {
      if (response.status === 404) {
        throw new Error("El servidor está desactualizado. Reinícialo en VS Code con Ctrl+Shift+F5 y vuelve a abrir la página.");
      }
      if (!response.ok) throw new Error((await response.text()) || "Error HTTP " + response.status);
      const lines = (await response.text()).trim().split("\n").map(JSON.parse);
      for (const item of lines) write(item.message, item.kind);
      return lines.at(-1).ok;
    }).catch(error => {
      write(error.message, "error");
      showToast(error.message || "No se pudo enviar el reinicio.");
      return false;
    });
    if (response) {
      connectedIp = "";
      remove.disabled = true;
      status.textContent = "Sin conectar";
      showToast("Comando de reinicio enviado.", "success");
    } else {
      showToast("No se pudo enviar el reinicio. Revisa el registro.");
    }
    connect.disabled = false;
    ip.disabled = false;
    remove.disabled = !connectedIp;
  }
})();
