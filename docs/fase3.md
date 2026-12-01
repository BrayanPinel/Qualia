# Proyecto Final: Qualia
## Fase 3: Frontend Web Reactivo (React + TypeScript) (25%)

**Plataforma SaaS multiempresa de evaluación de calidad de conversaciones con inteligencia artificial**

**Asignatura:** IS-305 Programación Web
**Sección:** 1500  
**Integrantes:** Brayan Pinel, Jonathan Ordoñez, Javier Flores  
**Docente:** CONSTANTINO SORTO REYES

> **Alcance de esta entrega:** cliente web en React 19 y TypeScript que consume la API de la fase 2: arquitectura por funcionalidades (Vertical Slicing), rutas protegidas por sesión y por rol, validación en vivo con Zod y React Hook Form en simetría con FluentValidation, un cliente Axios único con interceptores para el JWT y un extractor de errores que muestra el mensaje real del backend.

---

## 1. Visión Global de la Fase 3

### 1.1 Resumen de la entrega

La fase 3 pone una interfaz sobre los 37 endpoints de la fase 2. Cada rol de empresa entra a su propio inicio y ve solo el menú que le corresponde: el AdminEmpresa configura usuarios, campañas, rúbricas y suscripción; el Supervisor revisa evaluaciones y resuelve disputas; el Agente consulta sus llamadas, su desempeño y abre disputas; el Auditor ve reportes agregados. El PlatformAdmin tiene su propio inicio de sesión y administra las empresas.

El flujo central se puede recorrer completo desde el navegador: registrar una empresa, crear su equipo, publicar una rúbrica, cargar una grabación, ver cómo el worker la transcribe y la evalúa, escuchar el fragmento que sirve de evidencia de cada criterio, confirmar o ajustar la evaluación y resolver la disputa del agente.

El frontend tiene 12 módulos en `src/features/` y 161 archivos TypeScript. No usa librerías de componentes ni de iconos: los componentes base y la familia de iconos son propios.

### 1.2 Objetivo general

Construir un cliente web modular que consuma la API sin duplicar reglas de negocio, que bloquee a quien no tiene sesión o permiso y que valide cada formulario mientras el usuario escribe con las mismas reglas y mensajes del backend.

### 1.3 Objetivos específicos

1. Organizar el código por funcionalidad (`features/<módulo>/api`, `components`, `schemas`, `types`), como en el backend.
2. Proteger las rutas privadas con un guardia de navegación que exija JWT y, por grupo de rutas, el rol correcto.
3. Validar cada formulario con un schema de Zod en modo `onChange` que copie las reglas y los mensajes del validador de FluentValidation correspondiente.
4. Centralizar las peticiones en una sola instancia de Axios que adjunte el JWT y cierre la sesión ante un 401.
5. Mostrar los errores del backend tal como llegan en el `ErrorDto`, por campo cuando el backend los asocia a un campo.
6. Mantener la línea gráfica en un design system propio sobre Tailwind CSS 4, usable en escritorio y en móvil.

### 1.4 Tecnologías utilizadas

| Componente | Tecnología |
|---|---|
| Interfaz | React 19.3 con React Compiler y TypeScript 6.0 |
| Empaquetador | Vite 8.3 (servidor de desarrollo en `http://localhost:5173`) |
| Estilos | Tailwind CSS 4.3 con tokens propios en `src/index.css` |
| Enrutamiento | React Router 7.18 (`react-router-dom`) |
| Formularios y validación | React Hook Form 7.92, Zod 4.6 y `@hookform/resolvers` |
| HTTP | Axios 1.21 |
| Gráficas | Recharts 3.11 (solo en el módulo de desempeño) |
| Calidad | ESLint 10 con `eslint-plugin-react-hooks` 7 y `tsc -b` en el build |
| Paquetes | pnpm 10 |
| Configuración | `VITE_API_BASE_URL` en `frontend/.env`, ignorado por Git (plantilla `frontend/example.env`) |

---

## 2. Alcance Implementado

### 2.1 Funcionalidades entregadas

1. Portada pública con la propuesta del producto, una muestra interactiva de evidencia y los planes reales leídos de `GET /api/planes`.
2. Registro de empresa con el plan elegido desde la portada y validación en vivo.
3. Inicio de sesión de empresa y de plataforma, cierre de sesión y vencimiento automático al llegar `expiraEn`.
4. Inicio por rol con los pendientes de cada uno (llamadas por revisar, disputas abiertas, minutos del plan, promedios del mes).
5. Gestión de usuarios con tabla paginada, alta y edición en diálogos.
6. Campañas, asignación de agentes y supervisores, y editor de rúbricas con suma de pesos en vivo, publicación y "Usar como base" para crear una versión nueva.
7. Lista de llamadas con filtros, carga de una grabación y seguimiento del estado mientras el worker la procesa.
8. Detalle de llamada en dos columnas: evaluación por criterio con su cita y transcripción con reproductor; el botón "Escuchar" salta al instante del audio donde está la evidencia.
9. Bandeja de revisión del supervisor, confirmación y ajuste con selección de evidencias y aviso de conflicto si otra persona revisó primero.
10. Disputas: el agente las abre desde su evaluación y el supervisor las resuelve manteniendo o modificando las notas.
11. Desempeño: scorecard del agente, scorecards del equipo, gráfica de evolución de seis meses y gráfica de comparación del equipo; reporte agregado por campaña.
12. Suscripción: plan actual, pago simulado aprobado o rechazado y consumo de minutos por periodo.
13. Panel del PlatformAdmin con las empresas y el cambio de suscripción.

### 2.2 Fuera del alcance de esta fase

- Dockerfile y `docker-compose.yml` del sistema completo (fase 4).
- Despliegue en la nube e integración continua (fase 5).
- Pruebas automatizadas del frontend: la verificación se hizo con pruebas de extremo a extremo fuera del repositorio y una prueba manual completa (sección 8).
- Carga perezosa de vistas (`React.lazy`): el bundle supera los 500 kB y Vite lo advierte, pero no falla.

### 2.3 Ajustes del backend durante la fase

La fase 3 requirió cambios pequeños en la API. Todos tienen prueba de integración.

| Cambio | Motivo |
|---|---|
| Política CORS leída de `CORS_ALLOWED_ORIGINS` | El frontend corre en otro origen (`:5173`); fuera de Development no se permite ningún origen si falta la variable |
| Rutas de empresa bajo `/api/empresas/{empresaId}/…` | La URL indica la empresa y `FiltroEmpresaDeRuta` la compara con el JWT (404 si no coincide) |
| `llamadaId` en `DisputaDto` y `GET {e}/disputas/{id}` | El detalle de una disputa enlaza con su llamada |
| `GET {e}/campanas/{id}/usuarios` para el Supervisor asignado | Mostrar los nombres de los agentes en sus listas |
| `GET {e}/agentes/{id}/historial` y `…/me/historial` | Datos de la gráfica de evolución mensual |
| `POST {e}/llamadas` (carga manual) | Probar el sistema con grabaciones reales; se activa con `Procesamiento:CargaManualHabilitada` |
| Disputas en cualquier plan | Decisión del equipo: disputar es un derecho del agente |

`{e}` abrevia `/api/empresas/{empresaId}`.

---

## 3. Arquitectura del Frontend

### 3.1 Vertical Slicing

El frontend repite la organización del backend: cada módulo de negocio guarda junto lo que necesita.

| Carpeta | Contenido |
|---|---|
| `features/<módulo>/api/` | Funciones que llaman a la API con `apiClient` |
| `features/<módulo>/components/` | Vistas y componentes del módulo |
| `features/<módulo>/schemas/` | Schemas de Zod, espejo de los validadores del backend |
| `features/<módulo>/types/` | Tipos TypeScript, espejo exacto de los DTOs de C# en `camelCase` |
| `features/<módulo>/hooks/` | Hooks propios del módulo cuando hacen falta |

| Módulo (`features/`) | Épica | Vistas principales |
|---|---|---|
| `landing`, `empresas`, `auth` | EP-01 | Portada, registro, inicio de sesión, guardia de rutas |
| `usuarios`, `plataforma` | EP-01, EP-02 | Usuarios de la empresa, empresas de la plataforma |
| `suscripcion` | EP-02 | Plan, pago simulado y consumo |
| `campanas` | EP-03 | Campañas, asignaciones y rúbricas |
| `llamadas` | EP-04 | Lista, carga, detalle y bandeja de revisión |
| `revision`, `disputas` | EP-05 | Confirmar o ajustar, disputas |
| `desempeno`, `inicio` | EP-06 | Scorecards, gráficas, reportes e inicio por rol |

### 3.2 Estructura de carpetas

```
frontend/src/
├── App.tsx        Solo declara las rutas (SesionProvider + BrowserRouter)
├── index.css      Tokens del design system (@theme de Tailwind 4)
├── layouts/       AppLayout (barra lateral y cabecera móvil), MenuNavegacion, navegacion.ts, AuthLayout
├── shared/
│   ├── api/       apiClient, almacenSesion, rutaEmpresa, extraerMensajeErrorBackend, planesApi
│   ├── components/ Boton, Tarjeta, Tabla, Paginador, Formulario, Dialogo, Badge, Iconos, Logo, EstadosVista…
│   ├── hooks/     useConsulta (carga, error, recarga y datos anteriores mientras recarga)
│   ├── schemas/   Reglas comunes de Zod (email, contraseña, nombre)
│   ├── types/     ErrorDto, PaginaDto, roles, enums de estado
│   └── utils/     Formato de números, precios y fechas
└── features/      12 módulos de negocio
```

`App.tsx` no contiene lógica: igual que `Program.cs` en el backend, solo conecta las piezas. `shared/`, `layouts/` y `App.tsx` los modifica un solo integrante; los demás piden el cambio en su Pull Request.

### 3.3 Componentes compartidos

Las listas usan siempre `useConsulta` y los tres estados de vista: carga, error con botón "Reintentar" y vacío. Los formularios usan `CampoTexto`, `CampoSelector`, `CampoAreaTexto` y `CampoCasilla`, que muestran el error del campo debajo y lo anuncian a lectores de pantalla. Los diálogos usan el elemento nativo `<dialog>`, que atrapa el foco y se cierra con Esc.

---

## 4. Historias de Usuario Implementadas

| HU | Historia | Estado | Vistas |
|---|---|---|---|
| HU-01 | Registro de empresa | ✅ | `/`, `/registro` |
| HU-11 | Inicio de sesión | ✅ | `/login`, `/plataforma/login` |
| HU-08 | Aislamiento entre empresas | ✅ | Transversal: rutas con `empresaId` de la sesión y 404 del backend |
| HU-12 | Usuarios y asignaciones | ✅ | `/usuarios`, `/campanas/:id` |
| HU-06 | Control del plan | ✅ | `/suscripcion` |
| HU-07 | Administración de plataforma | ✅ | `/plataforma/empresas` |
| HU-02 | Campañas y rúbricas versionadas | ✅ | `/campanas`, `/campanas/:id/rubricas/:rubricaId` |
| HU-13 | Procesamiento asistido por IA | ✅ | `/llamadas` (cargar llamada, "Evaluar con IA", "Reintentar") |
| HU-03 | Consulta de evaluación y evidencia | ✅ | `/llamadas/:id` |
| HU-04 | Confirmación o ajuste | ✅ | `/revision`, `/revision/:llamadaId` |
| HU-05 | Consulta propia y disputa | ✅ | `/disputas`, `/disputas/:id` |
| HU-09 | Scorecard del agente | ✅ | `/desempeno` (Agente) |
| HU-10 | Desempeño del equipo | ✅ | `/desempeno`, `/reportes` |

---

## 5. Gobierno Ágil y Flujo de Trabajo

### 5.1 Reparto del frontend

| Integrante | Área |
|---|---|
| 1 (Brayan Pinel) | Base del proyecto, design system, `shared/`, CORS, autenticación, `RutaProtegida`, `AppLayout`, inicio por rol, usuarios, registro, plataforma, logotipo, portada y gráficas de desempeño |
| 2 (Javier Flores) | Campañas, asignaciones y rúbricas; revisión humana; disputas y su ajuste en el backend |
| 3 (Jonathan Ordoñez) | Llamadas (lista, detalle, carga y bandeja), desempeño y reportes, suscripción |

### 5.2 Ramas e integración

- Ramas `feat/f3-<módulo>-<pantalla>` que parten de `main` actualizado. La integración fue por Pull Request revisado (PR #25 a #35).
- Antes de cada Pull Request: `pnpm run lint` y `pnpm run build` sin errores.
- Un cambio en `shared/`, `layouts/` o `App.tsx` se pide al Integrante 1 para no generar conflictos en los archivos comunes.

### 5.3 Definition of Done verificada

- `pnpm run lint` y `pnpm run build` (`tsc -b` y `vite build`) sin errores.
- Tipos de `types/` iguales a los DTOs del backend; los enums son uniones de texto.
- Cada formulario con schema de Zod, `mode: 'onChange'` y botón deshabilitado mientras el formulario no es válido.
- Errores del backend mostrados con el extractor; ningún mensaje inventado en el frontend.
- Listas con estados de carga, error y vacío.
- Vista usable en móvil sin desplazamiento horizontal de la página.
- Sin secretos en el código: la URL de la API sale de `VITE_API_BASE_URL`.

### 5.4 Enlaces del proyecto

**URL del repositorio:** https://github.com/BrayanPinel/Qualia  
**URL de GitHub Projects:** https://github.com/users/BrayanPinel/projects/2

---

## 6. Rutas, Sesión y Seguridad en el Cliente

### 6.1 Rutas públicas y protegidas

| Ruta | Acceso |
|---|---|
| `/`, `/login`, `/plataforma/login`, `/registro` | Pública (con sesión, `/` lleva al inicio del rol) |
| `/inicio` | AdminEmpresa, Supervisor, Agente, Auditor |
| `/usuarios`, `/campanas`, `/campanas/:id`, `/campanas/:id/rubricas/:rubricaId`, `/suscripcion` | AdminEmpresa |
| `/llamadas`, `/llamadas/:id`, `/desempeno`, `/disputas`, `/disputas/:id` | AdminEmpresa, Supervisor, Agente |
| `/revision`, `/revision/:llamadaId` | Supervisor |
| `/reportes` | AdminEmpresa, Supervisor, Auditor |
| `/plataforma/empresas` | PlatformAdmin |
| `*` | Página "No encontrada" |

### 6.2 Guardia de navegación

`RutaProtegida` envuelve cada grupo de rutas. Sin sesión redirige al inicio de sesión con `replace` (la ruta privada no queda en el historial) y recuerda en `state.desde` a dónde iba el usuario. Con un rol no permitido muestra "Sin permiso" dentro del layout.

```tsx
export function RutaProtegida({ roles }: PropsRutaProtegida) {
  const { sesion } = useSesion()
  const ubicacion = useLocation()

  if (!sesion) {
    const destino = ubicacion.pathname.startsWith('/plataforma') ? '/plataforma/login' : '/login'
    return <Navigate to={destino} replace state={{ desde: ubicacion.pathname }} />
  }

  if (roles && !roles.includes(sesion.rol)) {
    return <SinPermisoView />
  }

  return <Outlet />
}
```

Tras iniciar sesión, la vista vuelve a `state.desde` solo si el rol nuevo puede abrir esa ruta (`rutaPermitidaParaRol`); si no, va al inicio de su rol. Así, quien entra después de otra persona en el mismo navegador no cae en "Sin permiso".

El guardia decide qué pantallas se muestran. La protección de los datos sigue en el backend, que valida el JWT, el rol, la empresa y la asignación en cada petición, aunque alguien llame a la API sin pasar por el frontend.

### 6.3 Estado de la sesión

| Pieza | Responsabilidad |
|---|---|
| `almacenSesion.ts` | Guarda la sesión en `localStorage` (`qualia.sesion`), descarta una sesión vencida o dañada al leerla y avisa a los suscriptores cuando cambia |
| `SesionProvider` | Expone la sesión con Context API, escucha los cambios del almacén y programa el cierre cuando llega `expiraEn` |
| `useSesion` | Hook para leer la sesión, abrirla y cerrarla desde cualquier componente |

`SesionActiva` contiene `accessToken`, `expiraEn`, `rol`, `empresaId`, `codigoEmpresa` y los datos del usuario. La sesión del PlatformAdmin no tiene empresa.

### 6.4 Interceptores de Axios

Hay una sola instancia de Axios en `shared/api/apiClient.ts`. Ningún componente escribe la cabecera `Authorization`.

```typescript
apiClient.interceptors.request.use((config) => {
  const sesion = leerSesion()
  if (sesion) {
    config.headers.Authorization = `Bearer ${sesion.accessToken}`
  }
  return config
})

apiClient.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    const esLogin = RUTAS_LOGIN.some((ruta) => error.config?.url?.endsWith(ruta))
    if (axios.isAxiosError(error) && error.response?.status === 401 && !esLogin) {
      borrarSesion()
    }
    return Promise.reject(error)
  },
)
```

Un 401 en cualquier ruta menos el inicio de sesión borra la sesión; `RutaProtegida` detecta el cambio y lleva al login. En las rutas de login el 401 significa "credenciales incorrectas" y se muestra en el formulario. El error siempre se propaga para que la vista lo muestre.

Las rutas de empresa se arman con `rutaEmpresa('/llamadas')`, que devuelve `/empresas/{empresaId de la sesión}/llamadas`. El frontend nunca toma la empresa de la URL del navegador.

---

## 7. Validación y Manejo de Errores

### 7.1 Zod en simetría con FluentValidation

Cada schema copia las reglas y los mensajes de su validador. Las reglas repetidas en varios validadores viven en `shared/schemas/camposComunes.ts`.

| Backend (`CrearUsuarioValidator`) | Frontend (`crearUsuarioSchema`) |
|---|---|
| `Nombre`: `NotEmpty`, de 3 a 100 caracteres sin contar espacios de los extremos | `nombreEntre3y100('El nombre es obligatorio.')`: `.trim().min(1).min(3).max(100)` |
| `Email`: `NotEmpty`, hasta 254 caracteres, `EmailAddress` | `emailObligatorio`: `.trim().min(1).max(254)` y formato de email |
| `Password`: `NotEmpty`, de 12 a 128 caracteres | `contrasenaNueva`: `.min(1).min(12).max(128)` |
| `Rol`: `NotNull`, `IsInEnum` | `.min(1)` y `.refine` contra `ROLES_EMPRESA` |

Los mensajes son los mismos en las dos capas, por ejemplo "La contraseña debe tener entre 12 y 128 caracteres.".

```typescript
const { register, handleSubmit, formState } = useForm<CrearUsuarioEntrada, unknown, CrearUsuarioFormulario>({
  resolver: zodResolver(crearUsuarioSchema),
  mode: 'onChange',
})
```

Con `mode: 'onChange'` el error aparece mientras el usuario escribe y el botón de guardar queda deshabilitado hasta que el formulario es válido. Las reglas entre campos (la suma de pesos de una rúbrica igual a 100, los criterios sin nombre repetido) usan `superRefine` y `register(campo, { deps })` para revalidar el campo relacionado.

Zod filtra los errores de forma antes de gastar una petición. Las reglas que dependen de la base de datos (email repetido, límite de supervisores del plan, rúbrica ya publicada) solo las puede responder el backend.

### 7.2 Extractor de errores del backend

`shared/api/extraerMensajeErrorBackend.ts` lee el `ErrorDto` de la fase 2 (`status`, `codigo`, `mensaje`, `errores`, `traceId`).

| Función | Uso |
|---|---|
| `extraerMensajeErrorBackend(error)` | Devuelve el mensaje real del backend, o un mensaje de conexión si no hubo respuesta |
| `leerErrorDto(error)` | Devuelve el `ErrorDto` para decidir por `codigo` (por ejemplo, 409 `REVISION_DESACTUALIZADA` muestra "Recargar evaluación") |
| `aplicarErroresAlFormulario(error, setError, campos)` | Pinta cada error en su campo y devuelve los que no corresponden a ningún campo para la alerta general |

El backend puede enviar las claves de `errores` en PascalCase (`"Password"`) o con índices (`"Criterios[0].Peso"`). El extractor las normaliza al nombre del campo del formulario (`password`, `criterios.0.peso`). Los conflictos se distinguen por `codigo`, nunca por el texto.

---

## 8. Experiencia de Usuario y Verificación

### 8.1 Línea gráfica

| Elemento | Decisión |
|---|---|
| Paleta | Carbón `#18181B` para la barra lateral y el texto, verde oliva `#4B5F45` para la acción principal, fondo alabastro `#F8F7F4` |
| Tipografía | Manrope para títulos, Inter para el texto, `tabular-nums` en números |
| Estados | Siempre con color, icono y texto. Procesamiento, oficial o por revisar, cumple o no cumple y disputa son cuatro ejes que no se mezclan: "Oficial" no significa "Cumple" |
| Formas | Radio de 8 px, bordes de 1 px, botones de 44 px de alto |
| Móvil | La barra lateral se convierte en cabecera con menú desplegable; las tablas ocultan columnas secundarias o se desplazan dentro de su contenedor |
| Accesibilidad | Enlace "Saltar al contenido", foco visible, errores asociados al campo y tablas ocultas para lectores de pantalla junto a cada gráfica |

### 8.2 Pruebas de extremo a extremo

Los scripts usan Edge sin interfaz y `playwright-core`, una base de datos aparte y la IA en modo simulado. Cada paso falla si hay un error de JavaScript, un `console.error`, una respuesta 5xx o una petición fallida.

| Script | Pasos | Cobertura |
|---|---|---|
| `01-publico-auth` | 19 | Portada, login, validación, menú por rol, 404, "Sin permiso", cierre de sesión, token alterado, registro, plataforma y vista móvil |
| `02-admin` | 23 | Usuarios, campañas, rúbricas, carga de llamada con audio real hasta la evaluación, audio firmado, suscripción, disputas, desempeño y reportes |
| `03-roles` | 24 | Agente, Supervisora (incluido el conflicto entre dos pestañas), supervisor sin campaña, Auditor y aislamiento entre Norte y Sur |

Resultado: 66 pasos correctos.

### 8.3 Prueba manual completa

El 30 de noviembre de 2026 se recorrió el sistema a mano, en escritorio y en móvil, con una empresa nueva: registro, login, creación del equipo, campaña y rúbrica, carga de una llamada, ajuste del supervisor, disputa del agente y su resolución, reportes del auditor y cambio de plan desde la plataforma. Lo que se encontró se corrigió en el commit `99e7966` (redirección según el rol tras el login, día de vencimiento en "Cambiar suscripción", minutos del plan en un mes sin consumo y textos).

### 8.4 Ejecución local

```powershell
cd frontend
pnpm install
Copy-Item example.env .env     # VITE_API_BASE_URL=http://localhost:5008/api
pnpm run dev                   # http://localhost:5173
pnpm run lint; pnpm run build  # obligatorios antes de un Pull Request
```

La API de la fase 2 debe estar corriendo en `http://localhost:5008`. Usuarios de prueba: código de empresa `demo-norte`, por ejemplo `sofia.supervisora@norte.demo`, contraseña `Qualia-Demo-2026`.

---

### Fuentes de la entrega

- **Proyecto Final:** requisitos y rúbrica de la fase 3.
- **Qualia, fases 1 y 2** (`docs/fase1.md`, `docs/fase2.md`): historias, contratos de la API, DTOs y validadores.
- **Repositorio Qualia:** código del frontend en `frontend/src`, Pull Requests #25 a #35 y commit `99e7966`.
