using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Qualia.Application.Common.Errores;
using Qualia.Application.Common.Models;
using Qualia.Application.Features.Campanas.Dtos;
using Qualia.Application.Features.Procesamiento;
using Qualia.Infrastructure.Procesamiento;
using Qualia.Tests.Integracion.Infraestructura;
using Norte = Qualia.Infrastructure.Persistence.Semillas.DatosDemo.Norte;

namespace Qualia.Tests.Integracion;

/// Idioma de las grabaciones por campaña: se guarda con la campaña y llega al transcriptor (Deepgram)
/// al procesar las llamadas de esa campaña.
[Collection(ColeccionPostgres.Nombre)]
public sealed class IdiomaCampanaIntegracionTests : IAsyncLifetime
{
    private readonly TranscriptorQueRegistra _transcriptor = new();
    private readonly QualiaApiFactory _api;

    public IdiomaCampanaIntegracionTests(PostgresFixture postgres)
    {
        _api = new QualiaApiFactory(postgres, $"qualia_idioma_{Guid.NewGuid():N}",
            configurarServicios: servicios =>
            {
                servicios.RemoveAll<ITranscriptor>();
                servicios.AddSingleton<ITranscriptor>(_transcriptor);
            });
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _api.DisposeAsync();

    [FactConDocker]
    public async Task La_campana_guarda_su_idioma_con_valor_predeterminado_y_solo_acepta_la_lista()
    {
        var admin = _api.ClienteComo(Norte.Admin);

        var sinIdioma = await QualiaApiFactory.LeerAsync<CampanaDto>(await admin.PostAsJsonAsync("/api/campanas", new { nombre = "Soporte general", activa = true }));
        var enIngles = await QualiaApiFactory.LeerAsync<CampanaDto>(await admin.PostAsJsonAsync("/api/campanas", new { nombre = "Support line", activa = true, idioma = "en" }));
        Assert.Equal("es", sinIdioma.Idioma);
        Assert.Equal("en", enIngles.Idioma);

        var invalido = await admin.PostAsJsonAsync("/api/campanas", new { nombre = "Ligne française", activa = true, idioma = "fr" });
        Assert.Equal(HttpStatusCode.BadRequest, invalido.StatusCode);
        var error = await QualiaApiFactory.LeerAsync<ErrorDto>(invalido);
        Assert.Contains(error.Errores!.Keys, k => k.Equals("idioma", StringComparison.OrdinalIgnoreCase));

        // Editar sin idioma lo conserva; con idioma lo cambia.
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/campanas/{enIngles.Id}", new { nombre = "Support line", activa = true })).StatusCode);
        Assert.Equal("en", (await BuscarAsync(enIngles.Id)).Idioma);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/campanas/{enIngles.Id}", new { nombre = "Support line", activa = true, idioma = "pt-BR" })).StatusCode);
        Assert.Equal("pt-BR", (await BuscarAsync(enIngles.Id)).Idioma);

        // Las campañas sembradas antes de este campo quedan en español.
        Assert.Equal("es", (await BuscarAsync(Norte.Campana)).Idioma);
    }

    [FactConDocker]
    public async Task El_procesador_transcribe_con_el_idioma_de_la_campana_de_la_llamada()
    {
        var admin = _api.ClienteComo(Norte.Admin);
        Assert.Equal(HttpStatusCode.NoContent,
            (await admin.PutAsJsonAsync($"/api/campanas/{Norte.Campana}", new { nombre = "Atención Hogar", activa = true, idioma = "es-419" })).StatusCode);

        var inicio = await _api.ClienteComo(Norte.Supervisora).PostAsync($"/api/llamadas/{Norte.Llamadas[0]}/evaluacion", null);
        Assert.True(inicio.StatusCode is HttpStatusCode.Accepted or HttpStatusCode.Conflict, await inicio.Content.ReadAsStringAsync());
        await _api.ProcesarColaAsync();

        Assert.True(_transcriptor.Idiomas.TryGetValue(Norte.Llamadas[0], out var idioma), "La llamada no llegó a transcribirse.");
        Assert.Equal("es-419", idioma);
    }

    private async Task<CampanaDto> BuscarAsync(Guid id)
    {
        var pagina = await QualiaApiFactory.LeerAsync<PaginaDto<CampanaDto>>(
            await _api.ClienteComo(Norte.Admin).GetAsync("/api/campanas?pagina=1&tamanoPagina=100"));
        return pagina.Items.Single(c => c.Id == id);
    }

    /// Transcriptor simulado que anota el idioma recibido por cada llamada.
    private sealed class TranscriptorQueRegistra : ITranscriptor
    {
        private readonly TranscriptorSimulado _simulado = new();

        public ConcurrentDictionary<Guid, string?> Idiomas { get; } = new();

        public Task<ResultadoTranscripcion> TranscribirAsync(SolicitudTranscripcion solicitud, CancellationToken cancellationToken)
        {
            Idiomas[solicitud.LlamadaId] = solicitud.Idioma;
            return _simulado.TranscribirAsync(solicitud, cancellationToken);
        }
    }
}
