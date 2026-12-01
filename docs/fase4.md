# Proyecto Final: Qualia
## Fase 4: Contenerización (Dockerización Local) (15%)

**Plataforma SaaS multiempresa de evaluación de calidad de conversaciones con inteligencia artificial**

**Asignatura:** IS-305 Programación Web
**Sección:** 1500  
**Integrantes:** Brayan Pinel, Jonathan Ordoñez, Javier Flores  
**Docente:** CONSTANTINO SORTO REYES

> **Alcance de esta entrega:** Dockerfile multi-stage para la API (.NET 10 SDK para compilar, runtime de ASP.NET sobre Alpine para ejecutar), Dockerfile multi-stage para el frontend (Node para compilar, Nginx para servir) y un `docker-compose.yml` que levanta PostgreSQL, la API y el frontend con un solo comando.

---

## 1. Visión Global de la Fase 4

### 1.1 Resumen de la entrega

Hasta la fase 3, levantar Qualia exigía tres terminales y las herramientas instaladas en cada computadora: PostgreSQL en Docker, el SDK de .NET 10 para la API y Node con pnpm para el frontend. En la fase 4 basta con Docker. Desde la raíz del repositorio, `docker compose up --build` construye las dos imágenes, crea la base de datos, aplica la migración, siembra los datos demo y deja el sistema completo en `http://localhost:3000`.

Los contenedores corren en modo Production, con la misma configuración que tendrá la nube en la fase 5: sin modo demo, con JWT y secretos tomados de variables de entorno.

### 1.2 Objetivo general

Empaquetar la API y el frontend en imágenes reproducibles y ligeras, y orquestarlas junto con PostgreSQL para que cualquier integrante ejecute el sistema completo con un solo comando y sin instalar el SDK de .NET ni Node.

### 1.3 Objetivos específicos

1. Construir la API con un Dockerfile multi-stage cuya imagen final no contenga el SDK.
2. Construir el frontend con un Dockerfile multi-stage cuya imagen final no contenga Node ni `node_modules`.
3. Servir la SPA con Nginx de forma que recargar una ruta interna no responda 404.
4. Orquestar base de datos, API y frontend en una red privada, con la API esperando a que PostgreSQL esté lista.
5. Mantener los secretos fuera del repositorio y fuera de las imágenes.
6. Preparar la API para correr detrás del proxy HTTPS de la nube.

### 1.4 Tecnologías utilizadas

| Componente | Tecnología |
|---|---|
| Compilación de la API | `mcr.microsoft.com/dotnet/sdk:10.0-alpine` |
| Ejecución de la API | `mcr.microsoft.com/dotnet/aspnet:10.0-alpine` |
| Compilación del frontend | `node:24-alpine` con pnpm 10.34.9 |
| Servidor del frontend | `nginx:alpine` |
| Base de datos | `postgres:16-alpine` |
| Orquestación | Docker Compose (`docker-compose.yml` en la raíz) |

---

## 2. Alcance Implementado

### 2.1 Entregables

| Archivo | Contenido |
|---|---|
| `backend/Dockerfile` | Imagen de la API en dos etapas |
| `backend/.dockerignore` | Excluye `bin/`, `obj/`, `.env`, las pruebas, las herramientas, los audios subidos y las respuestas crudas de la IA |
| `frontend/Dockerfile` | Imagen del frontend en dos etapas |
| `frontend/nginx.conf` | Servidor de la SPA con `try_files`, compresión y caché de assets |
| `frontend/.dockerignore` | Excluye `node_modules`, `dist` y los archivos `.env` |
| `docker-compose.yml` | Servicios `db`, `api` y `web`, con volúmenes y chequeos de salud |
| `example.env` | Plantilla de las variables del compose; la copia `.env` está en `.gitignore` |

### 2.2 Ajustes de la API para correr en contenedor

| Cambio | Motivo |
|---|---|
| La migración y la semilla ya no dependen de `IsDevelopment()` | Se activan con `BaseDatos__AplicarEsquemaAlIniciar` y `BaseDatos__SembrarDatosDemo`. En Development siguen activas desde `appsettings.Development.json` |
| Endpoint `GET /health` (`Configuracion/SaludApi.cs`) | Lo consultan Docker Compose y el proveedor de la nube. Responde `Healthy` solo si hay conexión con PostgreSQL |
| Encabezados del proxy (`Configuracion/ProxyInverso.cs`) | En la nube, el proxy termina el HTTPS y reenvía por HTTP. Sin leer `X-Forwarded-Proto`, la URL firmada del audio saldría con `http://` y el navegador la bloquearía en una página HTTPS. Se activa con `ProxyInverso__Habilitado=true` |
| Niveles de log en `appsettings.json` | En Production no se registra cada consulta SQL del worker (sondea la cola cada 5 segundos). Los errores de base de datos se siguen registrando |

### 2.3 Fuera del alcance de esta fase

- Despliegue en Neon, Render y Vercel (fase 5).
- Pipeline de integración continua en GitHub Actions (fase 5).
- Almacenamiento de audio en un servicio de objetos: en el compose los audios subidos viven en un volumen local.

---

## 3. Imagen de la API

### 3.1 Dockerfile multi-stage

```dockerfile
# ===== ETAPA 1: BUILD (SDK completo) =====
FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src

COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Qualia.Domain/Qualia.Domain.csproj Qualia.Domain/
COPY Qualia.Application/Qualia.Application.csproj Qualia.Application/
COPY Qualia.Infrastructure/Qualia.Infrastructure.csproj Qualia.Infrastructure/
COPY Qualia.API/Qualia.API.csproj Qualia.API/
RUN dotnet restore Qualia.API/Qualia.API.csproj

COPY Qualia.Domain/ Qualia.Domain/
COPY Qualia.Application/ Qualia.Application/
COPY Qualia.Infrastructure/ Qualia.Infrastructure/
COPY Qualia.API/ Qualia.API/
RUN dotnet publish Qualia.API/Qualia.API.csproj -c Release -o /app/publish --no-restore -p:UseAppHost=false

# ===== ETAPA 2: FINAL (solo el runtime de ASP.NET) =====
FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS final
WORKDIR /app
RUN apk add --no-cache krb5-libs
COPY --from=build --chown=1654:1654 /app/publish ./
COPY --from=build --chown=1654:1654 /src/Qualia.API/AudiosDemo ./AudiosDemo
RUN mkdir -p AudiosDemo/cargas RespuestasIA && chown -R 1654:1654 AudiosDemo RespuestasIA

USER 1654
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Qualia.API.dll"]
```

### 3.2 Decisiones

| Decisión | Motivo |
|---|---|
| Copiar primero los `.csproj` y restaurar | Docker guarda en caché la capa del `restore`. Si solo cambia el código, no vuelve a descargar los paquetes de NuGet |
| Copiar `Directory.Packages.props` y `global.json` antes del `restore` | El backend usa gestión central de paquetes: las versiones de NuGet viven en ese archivo y sin él el `restore` falla |
| `Qualia.Tests` y `herramientas` fuera de la imagen | No se ejecutan en producción |
| Imagen final sobre Alpine sin el SDK | 215 MB, sin compiladores dentro del contenedor |
| `krb5-libs` | Npgsql carga la librería de Kerberos al conectar y Alpine no la incluye; sin ella se registra un error en cada conexión |
| Usuario sin privilegios (UID 1654) | La imagen de ASP.NET trae el usuario `app`. La API corre con él y solo puede escribir en `AudiosDemo` y `RespuestasIA` |
| `AudiosDemo` dentro de la imagen | Son las grabaciones de la semilla demo. Los audios subidos van en `AudiosDemo/cargas`, que en el compose es un volumen |
| Puerto 8080 | Puerto predeterminado de las imágenes de ASP.NET desde .NET 8 |

---

## 4. Imagen del Frontend

### 4.1 Dockerfile multi-stage

```dockerfile
# ===== ETAPA 1: BUILD (Node + pnpm) =====
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@10.34.9
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm run build

# ===== ETAPA 2: PRODUCCIÓN (Nginx) =====
FROM nginx:alpine AS produccion
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

- `pnpm install --frozen-lockfile` instala exactamente las versiones del lock y falla si el lock no coincide con `package.json`.
- `VITE_API_BASE_URL` llega como argumento de construcción porque Vite escribe su valor dentro del JavaScript al compilar. Cambiarlo después en el contenedor no tiene efecto: hay que reconstruir la imagen.
- La imagen final pesa 95 MB y solo contiene Nginx con los archivos de `dist/`.

### 4.2 Configuración de Nginx

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache";
    }
}
```

| Directiva | Efecto |
|---|---|
| `try_files $uri $uri/ /index.html` | Una ruta que no es un archivo real, como `/llamadas` o `/revision/…`, devuelve `index.html` y React Router decide la vista. Sin esto, recargar una ruta interna responde 404 |
| Caché de `/assets/` por un año | Vite pone un hash en el nombre de cada archivo, así que un archivo con el mismo nombre nunca cambia |
| `index.html` sin caché | Cada despliegue carga los assets nuevos |

---

## 5. Orquestación con Docker Compose

### 5.1 Servicios

| Servicio | Imagen | Puerto en el host | Depende de |
|---|---|---|---|
| `db` | `postgres:16-alpine` | Ninguno | Ninguno |
| `api` | Construida desde `./backend` | 8080 | `db` sana |
| `web` | Construida desde `./frontend` | 3000 | `api` sana |

```yaml
api:
  build: ./backend
  environment:
    ASPNETCORE_ENVIRONMENT: Production
    ConnectionStrings__PostgresConnection: "Host=db;Port=5432;Database=${POSTGRES_DB};Username=${POSTGRES_USER};Password=${POSTGRES_PASSWORD}"
    Jwt__Key: ${JWT_KEY:?Falta JWT_KEY en .env}
    Audio__ClaveFirma: ${AUDIO_CLAVE_FIRMA:?Falta AUDIO_CLAVE_FIRMA en .env}
    CORS_ALLOWED_ORIGINS: http://localhost:3000
    BaseDatos__AplicarEsquemaAlIniciar: "true"
    BaseDatos__SembrarDatosDemo: "true"
    Procesamiento__CargaManualHabilitada: "true"
    IA__Modo: ${IA_MODO:-Simulado}
  depends_on:
    db:
      condition: service_healthy
  volumes:
    - audios:/app/AudiosDemo/cargas
  ports:
    - "8080:8080"
  healthcheck:
    test: ["CMD-SHELL", "wget -qO- http://localhost:8080/health || exit 1"]
```

### 5.2 Red y direcciones

| Conexión | Dirección | Motivo |
|---|---|---|
| API → PostgreSQL | `Host=db;Port=5432` | Dentro de la red de Compose, cada servicio se resuelve por su nombre. `localhost` dentro del contenedor de la API sería el propio contenedor |
| Navegador → frontend | `http://localhost:3000` | Puerto publicado `3000:80` |
| Navegador → API | `http://localhost:8080/api` | El JavaScript de React se ejecuta en el navegador, fuera de Docker, y usa el puerto publicado de la API |

Por la última fila, `CORS_ALLOWED_ORIGINS` vale `http://localhost:3000`: es el origen desde el que el navegador carga el frontend.

La base de datos no publica puerto. La API la alcanza por la red interna y así no choca con el PostgreSQL de desarrollo (`infra/docker-compose.yml`), que ya usa el 5432.

### 5.3 Arranque ordenado

- `db` tiene un chequeo con `pg_isready`. La API arranca solo cuando PostgreSQL acepta conexiones (`condition: service_healthy`), no cuando el contenedor apenas inició.
- `api` tiene un chequeo contra `/health`. El frontend arranca cuando la API ya respondió `Healthy`, con la migración aplicada.
- Al arrancar, la API aplica la migración, siembra los planes y las empresas demo, y enciende el worker de procesamiento.

### 5.4 Secretos y volúmenes

- Las variables salen del archivo `.env` de la raíz, que no se versiona. `example.env` es la plantilla.
- Si falta `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_KEY` o `AUDIO_CLAVE_FIRMA`, el compose se detiene con el nombre de la variable (sintaxis `${VARIABLE:?mensaje}`).
- La IA corre en modo `Simulado` por defecto. Con `IA_MODO=Real` y las claves de Deepgram y Groq, usa los proveedores reales.
- `pgdata` guarda la base de datos y `audios` las grabaciones subidas. Los dos sobreviven a `docker compose down`; `docker compose down -v` los borra.

---

## 6. Verificación

El sistema se levantó con `docker compose up --build` sobre una base vacía y se recorrió el flujo principal contra los contenedores:

| Prueba | Resultado |
|---|---|
| Estado de los servicios | `db` y `api` sanos, `web` arriba; `GET /health` responde `Healthy` |
| Migración y semilla | Aplicadas al primer arranque; en los siguientes, "No migrations were applied" |
| Frontend | `GET /` y `GET /llamadas` responden 200 con `index.html` |
| URL de la API en el JavaScript | El bundle servido por Nginx contiene `http://localhost:8080/api` |
| CORS | El preflight desde `http://localhost:3000` responde 204 con `Access-Control-Allow-Origin: http://localhost:3000` |
| Inicio de sesión | Token emitido para `sofia.supervisora@norte.demo` y para `silvia.supervisora@sur.demo` |
| Carga de una llamada | 201; el worker la lleva a `EvaluadaPorIA` en segundos con la IA simulada |
| Audio firmado | La URL temporal responde 206 `audio/wav` a una petición con `Range` |
| Aislamiento | El token de Sur pidiendo una llamada de Norte recibe 404 `EMPRESA_NO_ENCONTRADA` |
| Autenticación | Sin token o con el token alterado: 401 |
| Proxy de la nube | Con `ProxyInverso__Habilitado=true` y `X-Forwarded-Proto: https`, la URL del audio sale con `https://`; sin activarlo, la cabecera se ignora |
| Tamaño de las imágenes | API 215 MB, frontend 95 MB |

---

## 7. Ejecución

Requisito: Docker Desktop encendido.

```powershell
Copy-Item example.env .env     # completar POSTGRES_PASSWORD, JWT_KEY y AUDIO_CLAVE_FIRMA (mínimo 32 caracteres)
docker compose up --build
```

| Servicio | Dirección |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:8080/api |
| Salud de la API | http://localhost:8080/health |

Usuarios de prueba: código de empresa `demo-norte` o `demo-sur`, contraseña `Qualia-Demo-2026`.

```powershell
docker compose up --build -d   # en segundo plano
docker compose ps              # estado de los servicios
docker compose logs -f api     # log de la API en vivo
docker compose down            # detener y conservar los datos
docker compose down -v         # detener y borrar la base de datos y los audios
```

Para el desarrollo diario se mantiene el flujo de las fases anteriores: PostgreSQL con `infra/docker-compose.yml`, la API con `dotnet run` y el frontend con `pnpm run dev`.

---

### Fuentes de la entrega

- **Proyecto Final:** requisitos y rúbrica de la fase 4.
- **Qualia, fases 2 y 3** (`docs/fase2.md`, `docs/fase3.md`): configuración de la API y del frontend.
- **Repositorio Qualia:** `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml` y `example.env`.
