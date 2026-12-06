using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Qualia.Application.Common.Errores;
using Qualia.Application.Common.Models;
using Qualia.Application.Features.Disputas;
using Qualia.Application.Features.Disputas.Dtos;
using Qualia.Application.Features.Llamadas.Dtos;
using Qualia.Domain.Enums;
using Qualia.Infrastructure.Persistence;
using Qualia.Tests.Integracion.Infraestructura;
using Norte = Qualia.Infrastructure.Persistence.Semillas.DatosDemo.Norte;
using Sur = Qualia.Infrastructure.Persistence.Semillas.DatosDemo.Sur;

namespace Qualia.Tests.Integracion;

/// Disputas contra PostgreSQL real con el recorrido completo: el worker evalúa con IA, la supervisora confirma,
/// el agente disputa y la supervisora mantiene o modifica las notas (contrato de revisión humana).
/// Norte tiene plan Pro y Sur, Básico: disputar es un derecho del agente y funciona en ambos.
[Collection(ColeccionPostgres.Nombre)]
public sealed class DisputasIntegracionTests : IAsyncLifetime
{
    private const string Motivo = "No estoy de acuerdo: sí verifiqué la identidad del cliente al inicio.";
    private const string Resolucion = "Se revisó el audio completo y la evaluación se ajusta a la evidencia.";
    private readonly QualiaApiFactory _api;

    public DisputasIntegracionTests(PostgresFixture postgres)
    {
        _api = new QualiaApiFactory(postgres, $"qualia_disputas_{Guid.NewGuid():N}");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _api.DisposeAsync();

    [FactConDocker]
    public async Task El_agente_disputa_su_evaluacion_oficial_y_cada_rol_ve_solo_lo_suyo()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);

        var creada = await DisputarAsync(Norte.AgenteAndres, evaluacion.Id);

        Assert.Equal(HttpStatusCode.Created, creada.StatusCode);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(creada);
        Assert.Equal(EstadoDisputa.Abierta, disputa.Estado);
        Assert.Equal(evaluacion.Id, disputa.EvaluacionId);
        Assert.Null(disputa.Resolucion);
        Assert.Null(disputa.ResueltaPorId);

        Assert.Equal(1, (await ListarAsync(Norte.AgenteAndres)).Total);
        Assert.Equal(0, (await ListarAsync(Norte.AgenteAlicia)).Total);
        Assert.Equal(1, (await ListarAsync(Norte.Supervisora)).Total);
        Assert.Equal(0, (await ListarAsync(Norte.SupervisorSinCampana)).Total);
        Assert.Equal(1, (await ListarAsync(Norte.Admin)).Total);
        Assert.Equal(0, (await ListarAsync(Norte.Admin, "?estado=Resuelta")).Total);
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.ClienteComo(Norte.Auditor).GetAsync("/api/disputas")).StatusCode);
    }

    [FactConDocker]
    public async Task El_detalle_trae_la_llamada_y_respeta_el_alcance_de_cada_rol()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(await DisputarAsync(Norte.AgenteAndres, evaluacion.Id));

        Assert.Equal(Norte.Llamadas[0], disputa.LlamadaId);
        Assert.Equal(Norte.Llamadas[0], (await ListarAsync(Norte.Admin)).Items.Single().LlamadaId);

        foreach (var lector in new[] { Norte.AgenteAndres, Norte.Supervisora, Norte.Admin })
        {
            var detalle = await ObtenerAsync(lector, disputa.Id);
            Assert.Equal(HttpStatusCode.OK, detalle.StatusCode);
            var dto = await QualiaApiFactory.LeerAsync<DisputaDto>(detalle);
            Assert.Equal(disputa.Id, dto.Id);
            Assert.Equal(evaluacion.Id, dto.EvaluacionId);
            Assert.Equal(Norte.Llamadas[0], dto.LlamadaId);
            Assert.Equal(EstadoDisputa.Abierta, dto.Estado);
        }

        // Misma empresa, fuera del alcance del rol: 403. Otra empresa o inexistente: 404.
        Assert.Equal(GestionDisputas.CodigoDisputaFueraDeAlcance, await CodigoAsync(await ObtenerAsync(Norte.AgenteAlicia, disputa.Id)));
        Assert.Equal(GestionDisputas.CodigoDisputaFueraDeAlcance, await CodigoAsync(await ObtenerAsync(Norte.SupervisorSinCampana, disputa.Id)));
        Assert.Equal("ROL_NO_AUTORIZADO", await CodigoAsync(await ObtenerAsync(Norte.Auditor, disputa.Id)));
        var otraEmpresa = await ObtenerAsync(Sur.Supervisor, disputa.Id);
        Assert.Equal(HttpStatusCode.NotFound, otraEmpresa.StatusCode);
        Assert.Equal(GestionDisputas.CodigoDisputaNoEncontrada, await CodigoAsync(otraEmpresa));
        Assert.Equal(HttpStatusCode.NotFound, (await ObtenerAsync(Norte.Admin, Guid.NewGuid())).StatusCode);
    }

    [FactConDocker]
    public async Task Reglas_para_abrir_una_disputa()
    {
        var oficial = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var pendiente = await EvaluarConIAAsync(Norte.Llamadas[2], Norte.Supervisora);
        await MarcarParaRevisionAsync(pendiente.Id);

        Assert.Equal(GestionDisputas.CodigoEvaluacionNoOficial, await CodigoAsync(await DisputarAsync(Norte.AgenteAndres, pendiente.Id)));
        Assert.Equal(GestionDisputas.CodigoEvaluacionFueraDeAlcance, await CodigoAsync(await DisputarAsync(Norte.AgenteAlicia, oficial.Id)));
        Assert.Equal(HttpStatusCode.NotFound, (await DisputarAsync(Norte.AgenteAndres, Guid.NewGuid())).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await DisputarAsync(Norte.AgenteAndres, oficial.Id, "Muy corto")).StatusCode);
        Assert.Equal("ROL_NO_AUTORIZADO", await CodigoAsync(await DisputarAsync(Norte.Supervisora, oficial.Id)));

        Assert.Equal(HttpStatusCode.Created, (await DisputarAsync(Norte.AgenteAndres, oficial.Id)).StatusCode);
        var repetida = await DisputarAsync(Norte.AgenteAndres, oficial.Id);
        Assert.Equal(HttpStatusCode.Conflict, repetida.StatusCode);
        Assert.Equal(GestionDisputas.CodigoDisputaAbierta, await CodigoAsync(repetida));
    }

    [FactConDocker]
    public async Task Una_nota_de_70_o_mas_sin_falla_critica_no_se_puede_disputar()
    {
        // 80×30 % + 70×20 % + 70×30 % + 55×20 % = 70 exactos.
        var evaluacion = await AjustarAsync(Norte.Llamadas[0], c => c.Nombre switch
        {
            "Verificación de identidad" => 80m,
            "Cierre y despedida" => 55m,
            _ => 70m,
        });
        Assert.Equal(70m, evaluacion.PuntajeTotal);
        Assert.DoesNotContain(evaluacion.Criterios, c => c.FalloCritico);

        var respuesta = await DisputarAsync(Norte.AgenteAndres, evaluacion.Id);

        Assert.Equal(HttpStatusCode.Conflict, respuesta.StatusCode);
        Assert.Equal(GestionDisputas.CodigoEvaluacionAprobada, await CodigoAsync(respuesta));
        Assert.Equal(0, (await ListarAsync(Norte.AgenteAndres)).Total);
    }

    [FactConDocker]
    public async Task Una_nota_menor_a_70_se_puede_disputar()
    {
        // Igual que el caso anterior con el cierre un poco más bajo: 69.99.
        var evaluacion = await AjustarAsync(Norte.Llamadas[0], c => c.Nombre switch
        {
            "Verificación de identidad" => 80m,
            "Cierre y despedida" => 54.95m,
            _ => 70m,
        });
        Assert.Equal(69.99m, evaluacion.PuntajeTotal);

        Assert.Equal(HttpStatusCode.Created, (await DisputarAsync(Norte.AgenteAndres, evaluacion.Id)).StatusCode);
    }

    [FactConDocker]
    public async Task Con_falla_critica_se_puede_disputar_aunque_la_nota_sea_aprobatoria()
    {
        var evaluacion = await AjustarAsync(Norte.Llamadas[0], c => c.Nombre == "Verificación de identidad" ? 75m : 100m);
        Assert.True(evaluacion.PuntajeTotal >= 70m);
        Assert.Contains(evaluacion.Criterios, c => c.FalloCritico);

        Assert.Equal(HttpStatusCode.Created, (await DisputarAsync(Norte.AgenteAndres, evaluacion.Id)).StatusCode);
    }

    [FactConDocker]
    public async Task El_plan_basico_tambien_permite_disputar()
    {
        var evaluacion = await EvaluacionOficialAsync(Sur.Llamadas[0], Sur.Supervisor);

        var respuesta = await DisputarAsync(Sur.Agente, evaluacion.Id);

        Assert.Equal(HttpStatusCode.Created, respuesta.StatusCode);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(respuesta);
        Assert.Equal(EstadoDisputa.Abierta, disputa.Estado);
    }

    [FactConDocker]
    public async Task Mantener_resuelve_sin_cambiar_notas_e_incrementa_la_revision()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(await DisputarAsync(Norte.AgenteAndres, evaluacion.Id));

        var respuesta = await ResolverAsync(Norte.Supervisora, disputa.Id, new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision });

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        var resuelta = await QualiaApiFactory.LeerAsync<DisputaDto>(respuesta);
        Assert.Equal(EstadoDisputa.Resuelta, resuelta.Estado);
        Assert.Equal(Resolucion, resuelta.Resolucion);
        Assert.Equal(Norte.Supervisora, resuelta.ResueltaPorId);
        Assert.NotNull(resuelta.ResueltaEn);
        Assert.Equal(Norte.Llamadas[0], resuelta.LlamadaId);

        var despues = await EvaluacionAsync(Norte.Llamadas[0], Norte.Supervisora);
        Assert.Equal(evaluacion.Revision + 1, despues.Revision);
        Assert.Equal(evaluacion.Estado, despues.Estado);
        Assert.Equal(evaluacion.PuntajeTotal, despues.PuntajeTotal);

        var otraVez = await ResolverAsync(Norte.Supervisora, disputa.Id, new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = despues.Revision });
        Assert.Equal(GestionDisputas.CodigoDisputaResuelta, await CodigoAsync(otraVez));

        // Resuelta la anterior, el agente puede volver a disputar.
        Assert.Equal(HttpStatusCode.Created, (await DisputarAsync(Norte.AgenteAndres, evaluacion.Id)).StatusCode);

        await using var alcance = _api.Services.CreateAsyncScope();
        var auditoria = await alcance.ServiceProvider.GetRequiredService<QualiaDbContext>().Auditorias.IgnoreQueryFilters()
            .SingleAsync(a => a.Accion == "ResolverDisputa");   // inspección sin sesión
        Assert.Equal(Norte.Supervisora, auditoria.UsuarioId);
    }

    [FactConDocker]
    public async Task Modificar_aplica_el_ajuste_completo_mediante_la_revision_humana()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(await DisputarAsync(Norte.AgenteAndres, evaluacion.Id));
        var segmento = (await SegmentosAsync(Norte.Llamadas[0], Norte.Supervisora))[0];

        var respuesta = await ResolverAsync(Norte.Supervisora, disputa.Id, new
        {
            decision = "Modificar",
            resolucion = Resolucion,
            revisionEsperada = evaluacion.Revision,
            criterios = Ajustes(evaluacion, segmento, 77m),
        });

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        var despues = await EvaluacionAsync(Norte.Llamadas[0], Norte.Supervisora);
        Assert.Equal(EstadoEvaluacion.AjustadaPorSupervisor, despues.Estado);
        Assert.All(despues.Criterios, c => Assert.Equal(77m, c.PuntajeVigente));
        Assert.Equal(evaluacion.Criterios.Select(c => c.PuntajeIA), despues.Criterios.Select(c => c.PuntajeIA));
    }

    [FactConDocker]
    public async Task Un_error_en_la_resolucion_deja_la_disputa_abierta()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(await DisputarAsync(Norte.AgenteAndres, evaluacion.Id));
        var segmento = (await SegmentosAsync(Norte.Llamadas[0], Norte.Supervisora))[0];

        var desactualizada = await ResolverAsync(Norte.Supervisora, disputa.Id, new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision + 5 });
        var incompleta = await ResolverAsync(Norte.Supervisora, disputa.Id, new
        {
            decision = "Modificar", resolucion = Resolucion, revisionEsperada = evaluacion.Revision,
            criterios = Ajustes(evaluacion, segmento, 60m).Take(1),
        });
        var mantenerConCriterios = await ResolverAsync(Norte.Supervisora, disputa.Id, new
        {
            decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision,
            criterios = Ajustes(evaluacion, segmento, 60m),
        });
        var noAsignado = await ResolverAsync(Norte.SupervisorSinCampana, disputa.Id, new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision });
        var otraEmpresa = await ResolverAsync(Sur.Supervisor, disputa.Id, new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision });

        Assert.Equal("REVISION_DESACTUALIZADA", await CodigoAsync(desactualizada));
        Assert.True(incompleta.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Conflict);
        Assert.Equal(HttpStatusCode.BadRequest, mantenerConCriterios.StatusCode);
        Assert.Equal("CAMPANA_NO_ASIGNADA", await CodigoAsync(noAsignado));
        Assert.Equal(HttpStatusCode.NotFound, otraEmpresa.StatusCode);

        var actual = (await ListarAsync(Norte.Admin)).Items.Single();
        Assert.Equal(EstadoDisputa.Abierta, actual.Estado);
        Assert.Equal(evaluacion.Revision, (await EvaluacionAsync(Norte.Llamadas[0], Norte.Supervisora)).Revision);
    }

    [FactConDocker]
    public async Task Dos_resoluciones_simultaneas_solo_aplican_una()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);
        var disputa = await QualiaApiFactory.LeerAsync<DisputaDto>(await DisputarAsync(Norte.AgenteAndres, evaluacion.Id));
        var cuerpo = new { decision = "Mantener", resolucion = Resolucion, revisionEsperada = evaluacion.Revision };

        var respuestas = await Task.WhenAll(
            ResolverAsync(Norte.Supervisora, disputa.Id, cuerpo),
            ResolverAsync(Norte.Supervisora, disputa.Id, cuerpo));

        Assert.Single(respuestas, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Single(respuestas, r => r.StatusCode == HttpStatusCode.Conflict);
        Assert.Equal(evaluacion.Revision + 1, (await EvaluacionAsync(Norte.Llamadas[0], Norte.Supervisora)).Revision);
    }

    [FactConDocker]
    public async Task PostgreSQL_impone_una_disputa_abierta_por_evaluacion_y_resoluciones_completas()
    {
        var evaluacion = await EvaluacionOficialAsync(Norte.Llamadas[0], Norte.Supervisora);

        await AssertRechazoAsync("23505", db =>
        {
            db.Disputas.Add(NuevaDisputa(evaluacion.Id));
            db.Disputas.Add(NuevaDisputa(evaluacion.Id));
        });
        await AssertRechazoAsync("23514", db =>
        {
            var incompleta = NuevaDisputa(evaluacion.Id);
            incompleta.Estado = EstadoDisputa.Resuelta;   // sin resolución, resolutor ni fecha
            db.Disputas.Add(incompleta);
        });
    }

    private async Task AssertRechazoAsync(string sqlState, Action<QualiaDbContext> agregar)
    {
        await using var alcance = _api.Services.CreateAsyncScope();
        var db = alcance.ServiceProvider.GetRequiredService<QualiaDbContext>();
        agregar(db);
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.Equal(sqlState, Assert.IsType<Npgsql.PostgresException>(error.InnerException).SqlState);
    }

    private static Qualia.Domain.Entidades.Disputa NuevaDisputa(Guid evaluacionId) => new()
    {
        EmpresaId = Norte.Empresa, EvaluacionId = evaluacionId, Motivo = Motivo, CreadaEn = DateTime.UtcNow,
    };

    // ------------------------------------------------------------------ apoyo

    [FactConDocker]
    public async Task La_nota_oficial_de_la_IA_sin_fallas_se_puede_disputar_sin_revision_del_supervisor()
    {
        var evaluacion = await EvaluarConIAAsync(Norte.Llamadas[0], Norte.Supervisora);
        await using (var scope = _api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<QualiaDbContext>();
            await db.EvaluacionesIA.IgnoreQueryFilters().Where(e => e.Id == evaluacion.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(e => e.RequiereRevision, false));
            await db.DetallesEvaluacion.IgnoreQueryFilters().Where(d => d.EvaluacionId == evaluacion.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.PuntajeCriterio, 50m));
        }

        Assert.Equal(HttpStatusCode.Created, (await DisputarAsync(Norte.AgenteAndres, evaluacion.Id)).StatusCode);
    }

    private async Task MarcarParaRevisionAsync(Guid evaluacionId)
    {
        await using var scope = _api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<QualiaDbContext>();
        await db.EvaluacionesIA.IgnoreQueryFilters().Where(e => e.Id == evaluacionId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.RequiereRevision, true));
    }

    private async Task<EvaluacionDto> EvaluarConIAAsync(Guid llamadaId, Guid supervisorId)
    {
        var supervisor = _api.ClienteComo(supervisorId);
        Assert.Equal(HttpStatusCode.Accepted, (await supervisor.PostAsync($"/api/llamadas/{llamadaId}/evaluacion", null)).StatusCode);
        await _api.ProcesarColaAsync();
        return await EvaluacionAsync(llamadaId, supervisorId);
    }

    /// Evaluación oficial con nota reprobada (60), es decir, disputable.
    private Task<EvaluacionDto> EvaluacionOficialAsync(Guid llamadaId, Guid supervisorId) =>
        AjustarAsync(llamadaId, _ => 60m, supervisorId);

    /// La IA evalúa y la supervisora fija las notas con un ajuste completo, que deja la evaluación oficial.
    private async Task<EvaluacionDto> AjustarAsync(Guid llamadaId, Func<ResultadoCriterioDto, decimal> puntaje, Guid? supervisorId = null)
    {
        var supervisor = supervisorId ?? Norte.Supervisora;
        var propuesta = await EvaluarConIAAsync(llamadaId, supervisor);
        var segmento = (await SegmentosAsync(llamadaId, supervisor))[0];
        var ajuste = await _api.ClienteComo(supervisor).PutAsJsonAsync($"/api/evaluaciones/{propuesta.Id}/ajuste", new
        {
            revisionEsperada = propuesta.Revision,
            motivo = "Ajuste inicial del supervisor para oficializar la evaluación.",
            criterios = Ajustes(propuesta, segmento, puntaje),
        });
        Assert.True(ajuste.IsSuccessStatusCode, await ajuste.Content.ReadAsStringAsync());

        return await EvaluacionAsync(llamadaId, supervisor);
    }

    private async Task<EvaluacionDto> EvaluacionAsync(Guid llamadaId, Guid usuarioId) =>
        await QualiaApiFactory.LeerAsync<EvaluacionDto>(await _api.ClienteComo(usuarioId).GetAsync($"/api/llamadas/{llamadaId}/evaluacion"));

    private async Task<List<SegmentoDto>> SegmentosAsync(Guid llamadaId, Guid usuarioId) =>
        await QualiaApiFactory.LeerAsync<List<SegmentoDto>>(await _api.ClienteComo(usuarioId).GetAsync($"/api/llamadas/{llamadaId}/transcripcion"));

    /// Ajuste completo: todos los criterios con el mismo puntaje; el primero con una cita real.
    private static IEnumerable<object> Ajustes(EvaluacionDto evaluacion, SegmentoDto segmento, decimal puntaje) =>
        Ajustes(evaluacion, segmento, _ => puntaje);

    private static IEnumerable<object> Ajustes(EvaluacionDto evaluacion, SegmentoDto segmento, Func<ResultadoCriterioDto, decimal> puntaje) =>
        evaluacion.Criterios.Select((c, i) => (object)new
        {
            criterioId = c.CriterioId,
            puntaje = puntaje(c),
            justificacion = $"Revisión del criterio {c.Nombre} tras la disputa.",
            evidencias = i == 0
                ? new object[] { new { segmentoId = segmento.Id, citaTextual = segmento.TextoRedactado[..20] } }
                : [],
        }).ToList();

    private Task<HttpResponseMessage> DisputarAsync(Guid agenteId, Guid evaluacionId, string motivo = Motivo) =>
        _api.ClienteComo(agenteId).PostAsJsonAsync($"/api/evaluaciones/{evaluacionId}/disputas", new { motivo });

    private Task<HttpResponseMessage> ResolverAsync(Guid supervisorId, Guid disputaId, object cuerpo) =>
        _api.ClienteComo(supervisorId).PutAsJsonAsync($"/api/disputas/{disputaId}/resolucion", cuerpo);

    private Task<HttpResponseMessage> ObtenerAsync(Guid usuarioId, Guid disputaId) =>
        _api.ClienteComo(usuarioId).GetAsync($"/api/disputas/{disputaId}");

    private async Task<PaginaDto<DisputaDto>> ListarAsync(Guid usuarioId, string consulta = "") =>
        await QualiaApiFactory.LeerAsync<PaginaDto<DisputaDto>>(await _api.ClienteComo(usuarioId).GetAsync($"/api/disputas{consulta}"));

    private static async Task<string> CodigoAsync(HttpResponseMessage respuesta) =>
        (await QualiaApiFactory.LeerAsync<ErrorDto>(respuesta)).Codigo;
}
