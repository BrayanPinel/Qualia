# Frontend de Qualia (React + Vite). Build multi-stage: Node y pnpm compilan, y la imagen final
# solo lleva Nginx con los archivos estáticos de dist/ (sin Node ni node_modules).
# Contexto de construcción: la carpeta frontend/
#   docker build --build-arg VITE_API_BASE_URL=http://localhost:8080/api -t qualia-web ./frontend

# ===== ETAPA 1: BUILD (Node + pnpm) =====
FROM node:24-alpine AS build
WORKDIR /app
# Misma versión de pnpm que usa el equipo (lockfileVersion 9.0).
RUN npm install -g pnpm@10.34.9

# Primero el manifiesto y el lock: la capa del install se reutiliza si no cambian.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Vite escribe import.meta.env.VITE_* dentro del JS al compilar: la URL de la API se pasa como
# argumento de build. Cambiarla después en el contenedor no tiene efecto; hay que reconstruir.
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm run build

# ===== ETAPA 2: PRODUCCIÓN (Nginx) =====
FROM nginx:alpine AS produccion
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
