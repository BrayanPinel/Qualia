using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Qualia.API.Configuracion;
using Qualia.API.Middleware;
using Qualia.API.Seguridad;
using Qualia.Application;
using Qualia.Application.Common.Seguridad;
using Qualia.Infrastructure;
using Qualia.Infrastructure.Persistence;
using Scalar.AspNetCore;

// Variables de entorno desde backend/Qualia.API/.env (ignorado por Git).
// Se cargan ANTES de crear el builder y sin sobrescribir (NoClobber): una variable que ya
// existe en el entorno real (Docker, CI, pruebas) tiene prioridad sobre el archivo.
ArchivoEnv.Cargar();

var builder = WebApplication.CreateBuilder(args);

// Capas de Clean Architecture
builder.Services.AddApplication(builder.Configuration);
builder.Services.AddInfrastructure(builder.Configuration);

// Identidad del usuario actual (claims del token)
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<IUsuarioActual, UsuarioActualHttp>();

// Autenticación: JWT Bearer; en Development con ModoDemo también la cabecera X-Usuario-Demo.
builder.Services.AgregarAutenticacionQualia(builder.Configuration, builder.Environment);

// CORS para el frontend: orígenes en CORS_ALLOWED_ORIGINS (.env).
builder.Services.AgregarCorsQualia(builder.Configuration, builder.Environment);

// Rutas /api/empresas/{empresaId}/…: la empresa de la URL debe ser la de la sesión (404 si no).
builder.Services.AddControllers(o => o.Filters.Add<FiltroEmpresaDeRuta>())
    .AddJsonOptions(o =>
    {
        // Enumeraciones como texto ("EnCola", "Borrador"...), como en el contrato.
        o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        // Campos desconocidos de entrada se rechazan.
        o.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
    });

// Errores de enlace de modelo (JSON mal formado, campos desconocidos, tipos inválidos)
// con el mismo formato ErrorDto que el middleware global, en lugar de ProblemDetails.
builder.Services.Configure<ApiBehaviorOptions>(o =>
    o.InvalidModelStateResponseFactory = RespuestaModeloInvalido.Crear);

// Documento OpenAPI con los esquemas de autenticación (Scalar muestra dónde poner el token).
var modoDemoOpenApi = builder.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("Autenticacion:ModoDemo");
builder.Services.AddOpenApi(o => o.AgregarSeguridadQualia(modoDemoOpenApi));

// Cabeceras del proxy de la nube (HTTPS real) y endpoint de salud para Docker y el proveedor.
builder.Services.AgregarProxyInversoQualia();
builder.Services.AgregarSaludQualia();

var app = builder.Build();

// Primero de todo: el resto del pipeline debe ver el esquema real (https) de la petición.
app.UsarProxyInversoQualia();

// Migraciones y datos demo según BaseDatos:AplicarEsquemaAlIniciar y BaseDatos:SembrarDatosDemo.
// En Development vienen activos en appsettings.Development.json; en un contenedor o en la nube
// se activan con variables de entorno (BaseDatos__AplicarEsquemaAlIniciar=true).
await InicializadorBaseDatos.InicializarAsync(app.Services, app.Configuration);

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();

    // La raíz abre la documentación interactiva.
    app.MapGet("/", () => Results.Redirect("/scalar/v1")).ExcludeFromDescription();
}

app.UseMiddleware<ManejadorErroresMiddleware>();

// En desarrollo se usa el perfil http (sin puerto HTTPS); en la nube el proveedor termina el TLS.
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

// Antes de la autenticación: el preflight OPTIONS no lleva token. Las cabeceras CORS se agregan
// al iniciar la respuesta, así que también llegan en los ErrorDto del middleware de errores.
app.UseCors(PoliticaCors.Nombre);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks(SaludApi.Ruta);

app.Run();

// Necesario para las pruebas de integración (WebApplicationFactory de Program).
public partial class Program;
