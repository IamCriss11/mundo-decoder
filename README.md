# Mundo Decoder

Aplicación local para leer el contenido de códigos QR y administrar un dispositivo Android por ADB. El lector muestra el contenido del código. Cuando contiene texto UTF-8 codificado en Base64, también muestra ese texto decodificado.

## Inicio en Windows

1. En GitHub, selecciona **Code → Download ZIP** y descarga el proyecto.
2. Extrae todos los archivos del ZIP en una carpeta.
3. Haz doble clic en **Abrir Mundo Decoder.cmd**.
4. Mantén abierta la ventana de consola mientras uses la aplicación. El navegador se abrirá automáticamente.

Se necesita Windows de 64 bits. En el primer inicio se requiere Internet para descargar Node.js desde nodejs.org. El lanzador comprueba el archivo descargado y lo guarda en la carpeta local `.runtime`. ADB y las bibliotecas de la interfaz están incluidos en el proyecto.

## Leer un QR

Elige el modelo y después selecciona **Escanear QR** para usar la cámara, o **Texto del QR** para pegar su contenido. Para escanear, el equipo necesita una cámara disponible y debes conceder permiso al navegador. El QR se procesa en el equipo local.

Si la cámara no se abre, comprueba que esté conectada y disponible, y revisa los permisos de cámara de Windows y del navegador. También puedes pegar el texto del QR.

## Administrar Android por ADB

El dispositivo debe tener la depuración ADB habilitada y ser accesible desde el equipo que ejecuta Mundo Decoder por el puerto TCP 5555. Ingresa su IP, pulsa **Conectar** y acepta la autorización en el Android si aparece.

Al confirmar **Eliminar apps**, se ejecutan los ocho comandos para el usuario 0. El registro muestra las respuestas y verifica si los paquetes siguen instalados para ese usuario. Si la verificación termina correctamente, puedes elegir si reiniciar el dispositivo.

**Limitación conocida:** ADB puede conservar un dispositivo en su lista aunque ya no responda. En ese caso, la aplicación puede mostrar «Conectado» después de que la conexión haya agotado el tiempo de espera. Revisa el registro ADB y la conectividad del dispositivo si esto ocurre.

## Desarrollo

Con Node.js instalado, abre la carpeta en VS Code y pulsa **F5**. Para detener el servidor, pulsa **Shift+F5**.
