# API de Qualia (.NET 10). Build multi-stage: el SDK compila y la imagen final solo lleva
# el runtime de ASP.NET sobre Alpine (más ligera y sin compiladores en producción).
# Contexto de construcción: la carpeta backend/  ->  docker build -t qualia-api ./backend

# ===== ETAPA 1: BUILD (SDK completo) =====
FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src

# Primero solo lo que define las dependencias: si no cambia, Docker reutiliza la capa del restore.
# Directory.Packages.props tiene las versiones de NuGet (gestión central) y global.json el SDK.
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Qualia.Domain/Qualia.Domain.csproj Qualia.Domain/
COPY Qualia.Application/Qualia.Application.csproj Qualia.Application/
COPY Qualia.Infrastructure/Qualia.Infrastructure.csproj Qualia.Infrastructure/
COPY Qualia.API/Qualia.API.csproj Qualia.API/
RUN dotnet restore Qualia.API/Qualia.API.csproj

# Después el código. Las pruebas (Qualia.Tests) no entran a la imagen.
COPY Qualia.Domain/ Qualia.Domain/
COPY Qualia.Application/ Qualia.Application/
COPY Qualia.Infrastructure/ Qualia.Infrastructure/
COPY Qualia.API/ Qualia.API/
RUN dotnet publish Qualia.API/Qualia.API.csproj -c Release -o /app/publish --no-restore -p:UseAppHost=false

# ===== ETAPA 2: FINAL (solo el runtime de ASP.NET) =====
FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS final
WORKDIR /app

# Npgsql carga la librería de Kerberos (GSSAPI) al conectar; la imagen Alpine no la incluye
# y sin ella se registra un error en cada conexión nueva.
RUN apk add --no-cache krb5-libs

# La imagen trae el usuario sin privilegios "app" (UID 1654); la API corre con él.
COPY --from=build --chown=1654:1654 /app/publish ./
# Grabaciones de la semilla demo (.wav + .ground.json). Las subidas van en AudiosDemo/cargas,
# que en Docker Compose es un volumen para que sobrevivan al reinicio del contenedor.
COPY --from=build --chown=1654:1654 /src/Qualia.API/AudiosDemo ./AudiosDemo
RUN mkdir -p AudiosDemo/cargas RespuestasIA && chown -R 1654:1654 AudiosDemo RespuestasIA

USER 1654
# Desde .NET 8 las imágenes de ASP.NET escuchan en el 8080.
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Qualia.API.dll"]
