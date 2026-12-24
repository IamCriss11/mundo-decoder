FROM node:22-alpine
RUN apk add --no-cache android-tools
WORKDIR /app
COPY index.html adb-ui.js jsQR.js jsQR.LICENSE sweetalert2.all.min.js sweetalert2.LICENSE server.js ./
EXPOSE 8080
CMD ["node", "server.js"]
