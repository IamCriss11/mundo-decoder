# Mundo Decoder

Aplicación local para leer el contenido de códigos QR y administrar un dispositivo Android por ADB.

## Inicio con un clic en Windows

1. Descarga el repositorio con **Code → Download ZIP** y extrae toda la carpeta.
2. Haz doble clic en **Abrir Mundo Decoder.cmd**.
3. En el primer inicio, permite la descarga de Node.js desde nodejs.org. La aplicación verifica la descarga y la guarda dentro de la carpeta del proyecto.
4. El navegador se abrirá automáticamente. Mantén abierta la ventana de Mundo Decoder mientras la uses.

Necesitas Windows de 64 bits y conexión a Internet durante el primer inicio. El repositorio incluye ADB y las bibliotecas de la interfaz. La cámara necesita permiso del navegador.

## Android y ADB

Habilita la depuración ADB en el dispositivo, ingresa su IP y pulsa **Conectar**. Acepta la autorización en el dispositivo si aparece. Al confirmar **Eliminar apps**, se ejecutan los ocho comandos para el usuario 0 y se comprueba el resultado. Cuando la verificación finaliza correctamente, puedes elegir si reiniciar el dispositivo.

## Desarrollo

Con Node.js instalado, abre la carpeta en VS Code y pulsa F5. El servidor ejecuta ADB desde el equipo en el que se inicia, que debe poder alcanzar el dispositivo en el puerto 5555.

## Docker

Ejecuta `docker compose up -d --build` y abre http://localhost:8080 en el equipo que ejecuta Docker. El servicio está limitado a localhost.
