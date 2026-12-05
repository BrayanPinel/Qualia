# Qualia

> **La IA propone, el humano decide.**

Qualia es una plataforma web SaaS B2B dirigida a centros de contacto para gestionar la evaluación de calidad de llamadas mediante rúbricas configurables, asistencia de IA y validación humana. El sistema garantiza un aislamiento estricto de los datos de cada empresa (arquitectura Multi-tenant).

---

## Datos Academicos
* **Asignatura:** ISC-305 Programación Web
* **Proyecto:** Plataforma SaaS Multi-empresa (Proyecto Final)
* **Integrantes:** 
  * Brayan Pinel
  * Jonathan Ordoñez
  * Javier Flores

---

## Stack Tecnológico y Arquitectura

Este proyecto respeta los requerimientos del _Zero-Cost Stack_ y las prácticas vistas en clases de ingeniería de software:

### Backend
* **Tecnologías:** C# / .NET, PostgreSQL, Entity Framework Core (Code-First).
* **Arquitectura:** Clean Architecture (Domain, Application, Infrastructure, API) con aislamiento Multi-empresa vía Global Query Filters.
* **Seguridad:** Autenticación con Tokens JWT (EmpresaId encriptado como Claim).
* **Validación:** FluentValidation propagado por Middleware global.

### Frontend
* **Tecnologías:** React, TypeScript, Axios, react-router-dom.
* **Arquitectura:** Vertical Slicing (agrupación por funcionalidades).
* **Validación:** Zod + React Hook Form (en simetría con el backend).

### DevOps & Despliegue Cloud
* **Local:** Dockerfile multi-stage para la API (SDK → runtime ASP.NET sobre Alpine) y para el frontend (Node → Nginx), y Docker Compose que levanta PostgreSQL + API + frontend con un solo comando.
* **Producción (Cloud gratuita):** Neon (PostgreSQL), Render (API en Docker) y Netlify (frontend).
* **Integración continua:** GitHub Actions (`.github/workflows/ci.yml`) con lint, pruebas, imágenes Docker y despliegue de la API.

---

## Aplicación en producción

| Componente | Dirección |
|---|---|
| Frontend (Netlify) | https://qualia-f4mf.netlify.app |
| API (Render) | https://qualia-hlcs.onrender.com/api |
| Salud de la API | https://qualia-hlcs.onrender.com/health |

Usuarios de prueba: código de empresa `demo-norte` o `demo-sur`, contraseña `Qualia-Demo-2026` (por ejemplo `sofia.supervisora@norte.demo`). La API usa el plan gratuito de Render y se duerme tras 15 minutos sin visitas: la primera petición puede tardar cerca de un minuto.

Cada push a `main` pasa por el pipeline (lint, pruebas e imágenes Docker). Si todo sale bien, la API se redespliega en Render; Netlify publica el frontend con el mismo push. Detalle en [`docs/fase5.md`](docs/fase5.md).

---

## Estructura del Repositorio

El proyecto se divide en dos aplicaciones principales separadas físicamente:

```text
/
├── .github/           # Plantillas de Issues y flujos de GitHub Actions
├── backend/           # Solución .NET bajo Clean Architecture
├── frontend/          # Aplicación React/Vite bajo Vertical Slicing
├── docs/              # Documentación, diagramas ERD y contratos de interfaz
├── infra/             # PostgreSQL en Docker para el desarrollo diario
├── docker-compose.yml # Sistema completo en contenedores (db + api + web)
└── example.env        # Plantilla de variables del docker-compose.yml de la raíz
```

## Levantar todo con Docker

Requisito: Docker Desktop encendido.

```powershell
copy example.env .env      # completar POSTGRES_PASSWORD, JWT_KEY y AUDIO_CLAVE_FIRMA (mín. 32 caracteres)
docker compose up --build
```

| Servicio | Dirección |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:8080/api |
| Salud de la API | http://localhost:8080/health |

Al arrancar, la API aplica las migraciones y siembra los datos demo (empresas `demo-norte` y `demo-sur`, contraseña `Qualia-Demo-2026`). La IA corre en modo `Simulado`; para usar Deepgram y Groq, poner `IA_MODO=Real` y sus claves en `.env`. Los audios subidos se guardan en el volumen `audios`.

- `docker compose down` detiene todo y conserva los datos; `docker compose down -v` también borra la base de datos y los audios.
- La base no publica puerto, así que no choca con el PostgreSQL de `infra/` (5432).
- `VITE_API_BASE_URL` se fija al construir la imagen del frontend: si cambia, hay que reconstruir con `docker compose up --build`.

## Desarrollo local

Para programar a diario, solo PostgreSQL corre en Docker; la API y el frontend se ejecutan directamente en el equipo.

Requisitos: Docker Desktop encendido, SDK de .NET 10 (versión en `backend/global.json`), Node 24 y pnpm 10.

Desde la raíz, preparar las variables de entorno (solo la primera vez):

```powershell
copy infra\example.env infra\.env
copy backend\Qualia.API\example.env backend\Qualia.API\.env
copy frontend\example.env frontend\.env
```

La contraseña de `infra/.env` debe ser la misma que la de la cadena de conexión en `backend/Qualia.API/.env`.

Levantar la base de datos y la API:

```powershell
docker compose -f infra/docker-compose.yml up -d --wait
dotnet run --project backend/Qualia.API      # http://localhost:5008 (documentación en /scalar/v1)
```

En otra terminal, el frontend:

```powershell
cd frontend
pnpm install
pnpm run dev                                 # http://localhost:5173
```

En `Development` la API aplica las migraciones y siembra los datos demo al arrancar. La IA está configurada en modo `Real`: sin `Deepgram__ApiKey` y `Groq__ApiKey` en `backend/Qualia.API/.env`, usa el modo `Simulado`.

## Variables de entorno

Cada plantilla `example.env` se copia como `.env` en su misma carpeta. Los archivos `.env` no se versionan.

### Sistema completo en Docker (`example.env`)

| Variable | Descripción |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Usuario, contraseña y nombre de la base de datos. Obligatorias |
| `JWT_KEY` | Clave para firmar los JWT. Obligatoria, mínimo 32 caracteres |
| `AUDIO_CLAVE_FIRMA` | Clave para firmar las URL temporales de audio. Obligatoria, mínimo 32 caracteres |
| `IA_MODO` | `Simulado` (por defecto) o `Real` |
| `DEEPGRAM_API_KEY`, `GROQ_API_KEY` | Claves de IA, necesarias en modo `Real` |

### Desarrollo local

| Archivo | Variable | Descripción |
|---|---|---|
| `infra/example.env` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credenciales del PostgreSQL local |
| `backend/Qualia.API/example.env` | `ConnectionStrings__PostgresConnection` | Cadena de conexión; debe coincidir con `infra/.env` |
| `backend/Qualia.API/example.env` | `Jwt__Key` | Mínimo 32 caracteres. Si falta, en `Development` se usa una clave temporal |
| `backend/Qualia.API/example.env` | `Audio__ClaveFirma` | Mínimo 32 caracteres. Si falta, se genera una temporal al arrancar |
| `backend/Qualia.API/example.env` | `Deepgram__ApiKey`, `Groq__ApiKey` | Claves de IA. Si faltan, se usa el modo `Simulado` |
| `backend/Qualia.API/example.env` | `CORS_ALLOWED_ORIGINS` | Orígenes permitidos, separados por comas. Si falta, en `Development` se permite `http://localhost:5173` |
| `frontend/example.env` | `VITE_API_BASE_URL` | URL de la API. No es un secreto: queda escrita en el JavaScript compilado |

Las variables de producción (Render y Netlify) están en [`docs/fase5.md`](docs/fase5.md).
