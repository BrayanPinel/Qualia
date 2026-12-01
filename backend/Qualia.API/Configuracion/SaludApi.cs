using Microsoft.Extensions.Diagnostics.HealthChecks;
using Qualia.Infrastructure.Persistence;

namespace Qualia.API.Configuracion;

/// GET /health: lo consultan Docker Compose y el proveedor de la nube para saber si la API está viva.
/// Responde "Healthy" solo si además hay conexión con PostgreSQL; sin base de datos la API no sirve.
/// Es anónimo y no devuelve detalles internos.
internal static class SaludApi
{
    public const string Ruta = "/health";

    public static IServiceCollection AgregarSaludQualia(this IServiceCollection services)
    {
        services.AddHealthChecks().AddCheck<ChequeoBaseDatos>("postgres");
        return services;
    }
}

internal sealed class ChequeoBaseDatos(QualiaDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            return await db.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("Sin conexión con PostgreSQL.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Sin conexión con PostgreSQL.", ex);
        }
    }
}
