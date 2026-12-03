# Proyecto Final: Qualia
## Fase 5: Despliegue Cloud Automatizado (Zero-Cost Stack) (20%)

**Plataforma SaaS multiempresa de evaluación de calidad de conversaciones con inteligencia artificial**

**Asignatura:** IS-305 Programación Web
**Sección:** 1500  
**Integrantes:** Brayan Pinel, Jonathan Ordoñez, Javier Flores  
**Docente:** CONSTANTINO SORTO REYES

> **Alcance de esta entrega:** Qualia en producción con servicios gratuitos: PostgreSQL en Neon, la API en Render construida desde el Dockerfile de la fase 4 y el frontend en Netlify, todo por HTTPS. Un pipeline de GitHub Actions ejecuta lint, pruebas e imágenes Docker en cada cambio y, cuando el código entra a `main`, redespliega la API; Netlify publica el frontend con el mismo push.

---

## 1. Visión Global de la Fase 5

### 1.1 Resumen de la entrega

Qualia está publicada en internet y se puede usar desde cualquier navegador, incluido un celular:

| Componente | Servicio | Dirección |
|---|---|---|
| Frontend | Netlify | https://qualia-f4mf.netlify.app |
| API | Render (Docker) | https://qualia-hlcs.onrender.com/api |
| Base de datos | Neon (PostgreSQL 16) | Solo accesible desde la API |

```
Navegador (PC o celular)
        │ HTTPS
        ▼
Netlify ─── frontend React (dist/) ─── https://qualia-f4mf.netlify.app
        │ HTTPS + Authorization: Bearer <JWT>
        ▼
Render ──── API .NET 10 en Docker ──── https://qualia-hlcs.onrender.com
        │ SSL
        ▼
Neon ────── PostgreSQL 16

GitHub: push a main → Actions (lint, pruebas, imágenes Docker) → Deploy Hook de Render
        push a main → Netlify compila y publica el frontend
```

La API en producción usa la IA real: Deepgram transcribe y Groq evalúa. Al arrancar sobre la base vacía de Neon, aplicó la migración y sembró las empresas demo, así que la demostración no requiere preparar datos a mano.

### 1.2 Objetivo general

Desplegar el sistema completo en servicios gratuitos, conectados entre sí por HTTPS, y automatizar la integración para que cada cambio aprobado en `main` llegue a producción sin pasos manuales.

### 1.3 Objetivos específicos

1. Alojar la base de datos en un PostgreSQL gestionado y gratuito.
2. Ejecutar la API desde la misma imagen Docker de la fase 4, con la configuración en variables de entorno.
3. Publicar el frontend como sitio estático con soporte para las rutas de la SPA.
4. Restringir el acceso a la API al origen del frontend publicado (CORS).
5. Ejecutar lint, pruebas y construcción de imágenes en cada Pull Request y en cada push a `main`.
6. Desplegar la API solo cuando todo lo anterior pasa.

### 1.4 Tecnologías utilizadas

| Componente | Tecnología |
|---|---|
| Base de datos | Neon: PostgreSQL 16 gestionado, región AWS US East 1 (N. Virginia) |
| API | Render: Web Service con Docker, plan gratuito, región Virginia (US East) |
| Frontend | Netlify: sitio estático con build desde el repositorio, plan gratuito |
| Integración continua | GitHub Actions (`.github/workflows/ci.yml`) |
| Despliegue de la API | Deploy Hook de Render, guardado como secreto de GitHub |
| Proveedores de IA | Deepgram (transcripción) y Groq (evaluación) en modo Real |

---

## 2. Alcance Implementado

### 2.1 Entregables

| Archivo o configuración | Contenido |
|---|---|
| `.github/workflows/ci.yml` | Pipeline con los jobs `lint`, `test`, `docker` y `deploy` |
| `frontend/netlify.toml` | Comando de build, carpeta `dist`, Node 24 y redirección de la SPA a `index.html` |
| `frontend/package.json` → `"packageManager": "pnpm@10.34.9"` | Misma versión de pnpm en el equipo, el CI y Netlify |
| `frontend/vercel.json` | Configuración equivalente para Vercel (ver §2.3) |
| Servicio de Render | Imagen `backend/Dockerfile`, variables de entorno y chequeo de salud en `/health` |
| Proyecto de Netlify | Base directory `frontend` y la variable `VITE_API_BASE_URL` |
| Proyecto de Neon | Base `neondb` con conexión directa (sin pooler) |

### 2.2 Ajustes durante la fase

| Cambio | Motivo |
|---|---|
| Idioma de la campaña visible para el Supervisor (inicio y "Cargar llamada") | En la prueba en la nube, la supervisora no tenía cómo saber en qué idioma debía estar la grabación. `nombreIdioma` pasó a `shared/types/campanas.types.ts` |
| El job `deploy` también corre con **Run workflow** | Con la condición solo de `push`, al ejecutarlo a mano desde Actions se omitía |

### 2.3 Vercel y Netlify

La rúbrica pide el frontend en "Vercel o Netlify". Primero se configuró Vercel, pero un integrante no pudo crear su cuenta (Vercel bloqueó la verificación de su teléfono) y el proyecto quedó en la cuenta Hobby de otro integrante. En el plan Hobby, Vercel **bloquea los despliegues de commits cuyo autor no es el dueño de la cuenta** (`TEAM_ACCESS_REQUIRED`), tanto por la integración con Git como por la Vercel CLI desde Actions, y agregar miembros exige el plan de pago. Con tres personas haciendo commits, el frontend dejaba de actualizarse solo.

El frontend pasó a Netlify con la cuenta del dueño del repositorio. Como el repositorio es público, Netlify publica cualquier push a `main` sin importar quién hizo el commit. `vercel.json` se conserva con la integración Git apagada, por si se vuelve a usar.

### 2.4 Fuera del alcance de esta fase

- Almacenamiento de audio en un servicio de objetos: en el plan gratuito de Render el disco se borra al reiniciar, así que los audios subidos no sobreviven a un redespliegue. Los de la semilla vienen dentro de la imagen.
- Dominio propio: se usan los subdominios gratuitos de Netlify y Render.
- Ingesta automática de llamadas desde una central telefónica (webhook con API key por empresa): diseñada como siguiente paso del producto.

---

## 3. Base de Datos en Neon

- Proyecto `qualia`, PostgreSQL 16, región AWS US East 1 (N. Virginia), en la misma zona que Render para que cada consulta de la API no cruce el país.
- Se usa la **conexión directa**, sin el pooler de Neon: las migraciones de Entity Framework y Npgsql trabajan mejor sobre una conexión normal.
- Npgsql no acepta la URL `postgresql://…` que entrega Neon, así que la cadena se escribe en formato clave=valor:

```
Host=<host>.us-east-1.aws.neon.tech;Port=5432;Database=neondb;Username=<usuario>;Password=<contraseña>;SSL Mode=Require
```

- No se crearon tablas a mano. La API aplica la migración y siembra los planes y las empresas demo al arrancar (`BaseDatos__AplicarEsquemaAlIniciar` y `BaseDatos__SembrarDatosDemo`).

---

## 4. API en Render

### 4.1 Servicio

| Campo | Valor |
|---|---|
| Tipo | Web Service, lenguaje Docker, plan Free (0.1 CPU, 512 MB) |
| Rama | `main` |
| Root Directory | `backend` (Render construye `backend/Dockerfile`) |
| Health Check Path | `/health` |
| Auto-Deploy | Off: solo despliega cuando lo pide el pipeline |

### 4.2 Variables de entorno

La configuración vive en Render y no en el código ni en el repositorio. Los valores secretos no aparecen en este documento.

| Variable | Valor o uso |
|---|---|
| `PORT` | `8080`, el puerto en el que escucha el contenedor |
| `ProxyInverso__Habilitado` | `true` (ver §4.3) |
| `ConnectionStrings__PostgresConnection` | Cadena de Neon en formato clave=valor |
| `Jwt__Key` | Clave aleatoria de 64 caracteres para firmar los JWT |
| `Audio__ClaveFirma` | Clave aleatoria distinta para firmar las URL del audio |
| `CORS_ALLOWED_ORIGINS` | `https://qualia-f4mf.netlify.app`, sin barra final |
| `BaseDatos__AplicarEsquemaAlIniciar` | `true` |
| `BaseDatos__SembrarDatosDemo` | `true` |
| `Procesamiento__CargaManualHabilitada` | `true`, habilita "Cargar llamada" en el frontend |
| `IA__Modo` | `Real` |
| `Deepgram__ApiKey`, `Groq__ApiKey` | Claves de los proveedores de IA |

Las dos claves de firma se generaron con un generador criptográfico:

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

### 4.3 HTTPS detrás del proxy de Render

Render recibe la petición por HTTPS y la reenvía al contenedor por HTTP. Sin más configuración, ASP.NET Core ve `http` y la URL firmada del audio saldría con `http://`, que el navegador bloquea dentro de una página HTTPS (*mixed content*). Con `ProxyInverso__Habilitado=true`, la API lee la cabecera `X-Forwarded-Proto` (`Configuracion/ProxyInverso.cs`, fase 4) y genera la URL con `https://`.

### 4.4 CORS

`CORS_ALLOWED_ORIGINS` contiene solo el origen del frontend publicado. El navegador rechaza cualquier otro sitio que intente llamar a la API. CORS protege al navegador del usuario; la API sigue exigiendo el JWT en cada petición, aunque alguien la llame desde fuera de un navegador.

Un detalle de operación: al cambiar una variable en Render hay que redesplegar. Si solo se guarda, la API en ejecución no la ve. Durante la configuración, la API no autorizaba ningún origen hasta que se redesplegó.

---

## 5. Frontend en Netlify

| Campo | Valor |
|---|---|
| Repositorio y rama | `BrayanPinel/Qualia`, `main` |
| Base directory | `frontend` |
| Build command | `pnpm run build` (desde `netlify.toml`) |
| Publish directory | `frontend/dist` |
| Variable de entorno | `VITE_API_BASE_URL=https://qualia-hlcs.onrender.com/api` |
| Visitor access | Público (Netlify lo activa protegido con login de equipo y responde 401) |

```toml
[build]
  command = "pnpm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "24"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

- La redirección cumple la función del `try_files` de Nginx en la fase 4: una ruta como `/llamadas` no es un archivo real, así que Netlify devuelve `index.html` y React Router decide la vista.
- `VITE_API_BASE_URL` se escribe dentro del JavaScript al compilar. Si cambia, hay que volver a desplegar el sitio. No es un secreto: la dirección de la API se ve en la pestaña Network de cualquier navegador.

---

## 6. Integración y Despliegue Continuos

### 6.1 Pipeline

```
lint ──────┐
           ├──► docker ──► deploy (solo main: push o Run workflow)
test ──────┘
```

| Job | Qué hace | Depende de |
|---|---|---|
| `lint` | `pnpm install --frozen-lockfile`, `pnpm run lint` y `pnpm run build` del frontend | Ninguno |
| `test` | `dotnet test` del backend en Release | Ninguno |
| `docker` | Construye `backend/Dockerfile` y `frontend/Dockerfile` | `lint` y `test` |
| `deploy` | Llama al Deploy Hook de Render | `docker` |

- Los eventos son `pull_request` y `push` sobre `main`, y `workflow_dispatch` para ejecutarlo a mano.
- **Compuerta de calidad:** `docker` tiene `needs: [lint, test]` y `deploy` tiene `needs: [docker]`. Si una prueba falla, no se construye la imagen ni se despliega.
- **Sin despliegues desde un Pull Request:** `deploy` solo corre si `github.ref` es `main` y el evento es `push` o `workflow_dispatch`. En un PR se ejecutan las verificaciones y el despliegue queda omitido.
- **Pruebas con base de datos:** `ArranqueTests` y `ConexionPostgresTests` leen `backend/Qualia.API/.env` y necesitan un PostgreSQL. El job levanta uno como `service` y escribe esa `.env` apuntando a él. El resto de las pruebas crea su propia base con Testcontainers, que funciona porque el runner `ubuntu-latest` trae Docker.
- Una ejecución completa tarda unos 3 minutos: lint 0,6 min, pruebas 2,1 min, imágenes 0,8 min.

### 6.2 Despliegue de la API con Deploy Hook

```yaml
deploy:
  name: Desplegar la API en Render
  needs: [docker]
  if: github.ref == 'refs/heads/main' && (github.event_name == 'push' || github.event_name == 'workflow_dispatch')
  runs-on: ubuntu-latest
  steps:
    - name: Llamar al Deploy Hook de Render
      env:
        RENDER_DEPLOY_HOOK_URL: ${{ secrets.RENDER_DEPLOY_HOOK_URL }}
      run: |
        if [ -z "$RENDER_DEPLOY_HOOK_URL" ]; then
          echo "::warning::Falta el secreto RENDER_DEPLOY_HOOK_URL; no se desplegó la API."
          exit 0
        fi
        curl -fsS -X POST "$RENDER_DEPLOY_HOOK_URL" > /dev/null
```

- El Deploy Hook es una URL secreta de Render. Al recibir un POST, Render reconstruye la imagen desde `main` y reemplaza el contenedor.
- La URL vive en el secreto `RENDER_DEPLOY_HOOK_URL` de GitHub, que la oculta en los logs. Si alguien la obtiene puede forzar redespliegues, así que se regenera en Render cuando se expone.
- Render tiene Auto-Deploy apagado: la única forma de desplegar la API es que el pipeline apruebe el código.
- `curl -f` hace fallar el job si Render rechaza la URL, así que un secreto mal escrito no pasa desapercibido.

### 6.3 Despliegue del frontend

Netlify está conectado al repositorio y compila el frontend con cada push a `main`, en paralelo al pipeline. Su propio build falla si el frontend no compila, y en ese caso mantiene publicada la versión anterior.

### 6.4 Cómo se demuestra la compuerta

Se rompe una prueba en una rama y se abre un Pull Request. En la pestaña Checks, `test` sale en rojo con la aserción que falló, `docker` se omite y `deploy` no aparece. El código no puede llegar a producción por el pipeline.

---

## 7. Verificación

### 7.1 Pruebas contra producción

Se ejecutaron contra las URL públicas, enviando el `Origin` del frontend como lo hace el navegador:

| Prueba | Resultado |
|---|---|
| `GET /health` | 200 `Healthy` (conexión con Neon) |
| Frontend `/` y `/llamadas` | 200 con `index.html` |
| URL de la API dentro del JavaScript publicado | `https://qualia-hlcs.onrender.com/api` |
| Preflight CORS desde el frontend | Autorizado; un origen ajeno no |
| Inicio de sesión | Correcto para `demo-norte` y `demo-sur` |
| Evaluaciones de la semilla | 6 llamadas evaluadas con `modoIA=Real`: 4 oficiales y 2 en revisión |
| URL del audio | Sale con `https://`; responde 206 `audio/wav` a una petición con `Range` |
| Token de Sur pidiendo una llamada de Norte | 404 `EMPRESA_NO_ENCONTRADA` |
| Sin token o con el token alterado | 401 |
| Sesión de la supervisora en el navegador (Playwright) | Inicio y "Cargar llamada" muestran el idioma de la campaña, sin errores de JavaScript |

### 7.2 Pipeline

Las ejecuciones sobre `main` terminan con los cuatro jobs en verde, y el job `deploy` llama al Deploy Hook sin avisos. En los Pull Request el despliegue queda omitido, como se espera.

### 7.3 Prueba desde un celular

Se recorrió el flujo de la defensa desde un celular sobre `https://qualia-f4mf.netlify.app`: inicio de sesión de la supervisora, carga de una grabación de dos voces, evaluación con la IA real y reproducción del fragmento de una evidencia con "Escuchar".

---

## 8. Operación en Planes Gratuitos

| Límite | Efecto | Cómo se maneja |
|---|---|---|
| Render se duerme tras 15 minutos sin visitas | La primera petición tarda cerca de un minuto y el worker se detiene mientras duerme | Antes de una demostración, abrir `/health` y esperar `Healthy` |
| Render no tiene disco persistente | Los audios subidos se pierden al reiniciar o redesplegar | En una demostración, la llamada se carga y se evalúa en la misma sesión |
| Neon suspende la base tras 5 minutos sin uso | La primera consulta tarda unos segundos | Lo cubre el mismo paso de despertar la API |
| Groq gratuito: 8000 tokens por minuto | Varias llamadas largas seguidas pueden esperar | `ClienteGroq` respeta `retry-after` y reintenta |
| Semilla activa en producción | Los usuarios demo con contraseña conocida entran a la URL pública | Aceptable para la evaluación académica; después se apaga `BaseDatos__SembrarDatosDemo` o el servicio |

---

### Fuentes de la entrega

- **Proyecto Final:** requisitos y rúbrica de la fase 5.
- **Qualia, fase 4** (`docs/fase4.md`): Dockerfiles, `/health` y encabezados del proxy.
- **Repositorio Qualia:** `.github/workflows/ci.yml`, `frontend/netlify.toml`, `frontend/vercel.json` y la configuración de Render, Netlify y Neon descrita aquí.
