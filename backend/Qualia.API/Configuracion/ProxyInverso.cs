using Microsoft.AspNetCore.HttpOverrides;

namespace Qualia.API.Configuracion;

/// En la nube (Render) la API corre detrás de un proxy que termina el HTTPS y le reenvía la petición
/// por HTTP. Sin leer X-Forwarded-Proto, Request.Scheme vale "http" y la URL firmada del audio sale
/// con http://, que el navegador bloquea en una página HTTPS (mixed content).
/// Se activa solo con ProxyInverso__Habilitado=true: sin un proxy delante, cualquier cliente podría
/// falsear esas cabeceras.
internal static class ProxyInverso
{
    public const string Clave = "ProxyInverso:Habilitado";

    public static IServiceCollection AgregarProxyInversoQualia(this IServiceCollection services) =>
        services.Configure<ForwardedHeadersOptions>(o =>
        {
            o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            // El proveedor no publica IPs fijas para su proxy: se confía en el que tenga delante.
            o.KnownIPNetworks.Clear();
            o.KnownProxies.Clear();
        });

    public static void UsarProxyInversoQualia(this WebApplication app)
    {
        if (app.Configuration.GetValue<bool>(Clave))
        {
            app.UseForwardedHeaders();
        }
    }
}
