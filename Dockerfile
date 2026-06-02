# Dockerfile para Cloud Price Tracker
# --- ETAPA 1: COMPILAR EL FRONTEND ---
FROM node:20-alpine AS builder
WORKDIR /app

# Copiar configuraciones de dependencias del frontend
COPY client/package*.json ./client/
RUN npm install --prefix client

# Copiar el código del frontend y generar la build de producción
COPY client/ ./client/
RUN npm run build --prefix client

# --- ETAPA 2: SERVIDOR DE PRODUCCIÓN ---
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

# Copiar configuraciones de dependencias del backend (root)
COPY package*.json ./
RUN npm install --only=production

# Copiar el código del backend y la build estática generada del frontend
COPY server/ ./server/
COPY --from=builder /app/client/dist ./client/dist

# El puerto por defecto es 3001, o el que asigne Cloud Run mediante PORT
EXPOSE 3001
ENV PORT=3001

# Comando de inicio del servidor unificado
CMD ["node", "server/server.js"]
