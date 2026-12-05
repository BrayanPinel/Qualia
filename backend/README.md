# Qualia: backend

API REST en .NET 10 con Entity Framework Core y PostgreSQL, organizada según Clean Architecture.

## Capas

| Proyecto | Responsabilidad | Referencia a |
|---|---|---|
| `Qualia.Domain` | Entidades, enumeraciones y reglas de dominio | Ninguno |
| `Qualia.Application` | Casos de uso agrupados por funcionalidad (`Features/`), interfaces y validación | Domain |
| `Qualia.Infrastructure` | Persistencia, proveedores de IA, audio, procesamiento y seguridad | Application |
| `Qualia.API` | Controladores, middleware, autenticación y configuración de arranque | Application, Infrastructure |
| `Qualia.Tests` | Pruebas unitarias y de integración (xUnit) | API, Application, Infrastructure |

## Ejecución

La preparación de los archivos `.env` y de la base de datos está en la sección "Desarrollo local" del [README principal](../README.md). Con la base levantada, desde `backend/`:

```powershell
dotnet run --project Qualia.API      # http://localhost:5008 (documentación en /scalar/v1)
```

## Pruebas

```powershell
dotnet test
```

- Docker debe estar encendido: las pruebas de integración crean su propio PostgreSQL con Testcontainers.
- `ArranqueTests` y `ConexionPostgresTests` leen `Qualia.API/.env`. `ConexionPostgresTests` necesita además el PostgreSQL de `infra/` en ejecución.
- La prueba con IA real se omite por defecto porque consume crédito. Se activa con la variable de entorno `QUALIA_PRUEBAS_IA_REAL=1`.

## Migraciones

Las migraciones están en `Qualia.Infrastructure/Persistence/Migrations`. En `Development` se aplican solas al arrancar la API.

Para crear una nueva, desde `backend/`:

```powershell
dotnet tool restore
dotnet ef migrations add NombreDeLaMigracion --project Qualia.Infrastructure --startup-project Qualia.API --output-dir Persistence/Migrations
```

## Audios de demostración

`herramientas/GenerarAudiosDemo.cs` genera los audios ficticios a partir de los guiones de `Qualia.API/AudiosDemo/guiones`. Usa Deepgram, por lo que necesita `Deepgram__ApiKey` y consume crédito.

```powershell
dotnet run herramientas/GenerarAudiosDemo.cs               # solo los que faltan
dotnet run herramientas/GenerarAudiosDemo.cs -- --forzar   # regenera todos
```
