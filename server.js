const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const { spawn } = require("node:child_process");
const desktop = process.argv.includes("--administrar");
const PORT = desktop ? 0 : Number(process.env.PORT || 8080);
const ADB =
  process.env.ADB_PATH ||
  (process.platform === "win32" ? path.join(__dirname, "adb.exe") : "adb");
const packages = [
  "com.ipgglobe.agentService",
  "com.ipg.apkadapter",
  "com.ipgglobe.factoryTest",
  "com.ipgglobe.adb",
  "com.ipgglobe.fhstbconfig",
  "com.ipgglobe.upgrade",
  "com.ipgglobe.remotedebugserver",
  "com.ipgglobe.stbcheck",
];
function run(args) {
  return new Promise((resolve) => {
    let out = "",
      err = "",
      done = false;
    const child = spawn(ADB, args, { windowsHide: true });
    const timer = setTimeout(() => {
      child.kill();
      finish(1, "Tiempo de espera agotado");
    }, 20000);
    function finish(code, error = "") {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ code, output: (out + err + error).trim() });
    }
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", (e) => finish(1, e.message));
    child.on("close", (code) => finish(code));
  });
}
function allowed(req) {
  const host = req.headers.host || "";
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) return false;
  const origin = req.headers.origin;
  return !origin || origin === `http://${host}`;
}
const server = http.createServer(async (req, res) => {
  if (!allowed(req)) {
    res.writeHead(403);
    return res.end("Acceso denegado");
  }
  if (
    req.method === "GET" &&
    ["/", "/adb-ui.js", "/jsQR.js", "/sweetalert2.all.min.js"].includes(req.url)
  ) {
    const name = req.url === "/" ? "index.html" : req.url.slice(1);
    res.writeHead(200, {
      "Content-Type": name.endsWith(".js")
        ? "text/javascript; charset=utf-8"
        : "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    return fs.createReadStream(path.join(__dirname, name)).pipe(res);
  }
  if (
    req.method !== "POST" ||
    !["/api/connect", "/api/remove", "/api/reboot"].includes(req.url)
  ) {
    res.writeHead(404);
    return res.end();
  }
  if (
    !req.headers.origin ||
    req.headers["content-type"] !== "application/json"
  ) {
    res.writeHead(403);
    return res.end("Solicitud no permitida");
  }
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 1024) {
      res.writeHead(413);
      return res.end();
    }
  }
  let ip;
  try {
    ip = JSON.parse(data).ip;
  } catch {
    res.writeHead(400);
    return res.end("JSON inválido");
  }
  if (typeof ip !== "string" || net.isIP(ip) !== 4) {
    res.writeHead(400);
    return res.end("Ingresa una dirección IPv4 válida");
  }
  const serial = `${ip}:5555`;
  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const send = (message, extra = {}) =>
    res.write(JSON.stringify({ message, ...extra }) + "\n");
  if (req.url === "/api/connect") {
    send(`adb connect ${serial}`, { kind: "command" });
    const result = await run(["connect", serial]);
    send(result.output || "Sin respuesta de ADB", {
      kind:
        result.code === 0 && !/failed|cannot|unable|error/i.test(result.output)
          ? "info"
          : "error",
    });
    const state = await run(["-s", serial, "get-state"]);
    const ok = state.code === 0 && state.output.trim() === "device";
    send(
      ok
        ? "Conexión establecida."
        : "No se pudo verificar la conexión. Revisa la depuración y la autorización en el dispositivo.",
      { ok, kind: ok ? "success" : "error" },
    );
  } else if (req.url === "/api/reboot") {
    const state = await run(["-s", serial, "get-state"]);
    if (state.code !== 0 || state.output.trim() !== "device") {
      send("El dispositivo no está conectado o autorizado.", {ok:false, kind:"error"});
    } else {
      send(`adb -s ${serial} reboot`, {kind:"command"});
      const result = await run(["-s", serial, "reboot"]);
      const ok = result.code === 0;
      send(ok ? "Comando de reinicio enviado. Espera a que el dispositivo vuelva a conectarse." : (result.output || "No se pudo enviar el reinicio."), {ok, kind:ok ? "success" : "error"});
    }
  } else {
    const state = await run(["-s", serial, "get-state"]);
    if (state.code !== 0 || state.output.trim() !== "device") {
      send("El dispositivo no está conectado o autorizado.", { ok: false });
      return res.end();
    }
    let removed = 0;
    for (const pkg of packages) {
      send(`adb -s ${serial} shell pm uninstall --user 0 ${pkg}`, {
        kind: "command",
      });
      const result = await run([
        "-s",
        serial,
        "shell",
        "pm",
        "uninstall",
        "--user",
        "0",
        pkg,
      ]);
      const success =
        result.code === 0 &&
        /^Success$/m.test(result.output.replace(/\r/g, "")) &&
        !/failure|error:/i.test(result.output);
      if (success) removed++;
      send(
        result.output || `Sin confirmación de ADB (código ${result.code}).`,
        { kind: success ? "success" : "error" },
      );
    }
    send(
      `Eliminaciones confirmadas por ADB: ${removed} de ${packages.length}.`,
      { kind: "info" },
    );
    send(`adb -s ${serial} shell pm list packages -d`, { kind: "command" });
    const disabled = await run([
      "-s",
      serial,
      "shell",
      "pm",
      "list",
      "packages",
      "-d",
    ]);
    const disabledOk =
      disabled.code === 0 &&
      !/^(error|failure|exception)/im.test(disabled.output);
    send(
      disabled.output ||
        (disabledOk
          ? "No hay paquetes deshabilitados."
          : "No se pudo consultar los paquetes deshabilitados."),
      { kind: disabledOk ? "info" : "error" },
    );
    send(`adb -s ${serial} shell pm list packages --user 0`, {
      kind: "command",
    });
    const installed = await run([
      "-s",
      serial,
      "shell",
      "pm",
      "list",
      "packages",
      "--user",
      "0",
    ]);
    const listOk =
      installed.code === 0 &&
      !/^(error|failure|exception)/im.test(installed.output) &&
      /(?:^|\n)package:/m.test(installed.output);
    if (!listOk) {
      send(
        installed.output ||
          "No se pudo verificar la lista de paquetes instalados.",
        { ok: false, kind: "error" },
      );
    } else {
      const names = new Set(
        installed.output
          .split(/\r?\n/)
          .filter((line) => line.startsWith("package:"))
          .map((line) => line.slice(8).trim()),
      );
      const remaining = packages.filter((pkg) => names.has(pkg));
      for (const pkg of packages) {
        send(
          names.has(pkg)
            ? `${pkg}: sigue instalado para el usuario 0.`
            : `${pkg}: no instalado para el usuario 0.`,
          { kind: names.has(pkg) ? "error" : "success" },
        );
      }
      const ok = remaining.length === 0 && disabledOk;
      send(
        ok
          ? "Verificación completada: las apps eliminadas no están instaladas."
          : "Verificación completada con incidencias. Revisa el registro.",
        { ok, kind: ok ? "success" : "error" },
      );
    }
  }
  res.end();
});
server.listen(PORT, desktop ? "127.0.0.1" : "0.0.0.0", () => {
  const url = "http://127.0.0.1:" + server.address().port;
  console.log("Mundo Decoder: " + url);
  if (desktop && !process.argv.includes("--sin-navegador"))
    spawn("explorer.exe", [url], { windowsHide: true });
});
