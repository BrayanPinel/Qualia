using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Qualia.Application.Common.Errores;
using Qualia.Application.Common.Models;
using Qualia.Application.Features.Desempeno;
using Qualia.Application.Features.Desempeno.Dtos;
using Qualia.API.Seguridad;

namespace Qualia.API.Controllers;

/// Scorecards de agentes y reporte agregado por campaña.
[ApiController]
[Authorize]
[Route(RutasEmpresa.Prefijo)]
[Produces("application/json")]
[ProducesResponseType<ErrorDto>(StatusCodes.Status400BadRequest)]
[ProducesResponseType<ErrorDto>(StatusCodes.Status401Unauthorized)]
[ProducesResponseType<ErrorDto>(StatusCodes.Status403Forbidden)]
[ProducesResponseType<ErrorDto>(StatusCodes.Status404NotFound)]
[Tags("Desempeño")]
public sealed class DesempenoController(ConsultasDesempeno desempeno) : ControllerBase
{
    /// Scorecard propio del agente en una campaña y mes (YYYY-MM; por defecto el mes en curso).
    [HttpGet("agentes/me/scorecard")]
    [EndpointSummary("Mi scorecard")]
    [ProducesResponseType<ScorecardDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ScorecardDto>> Propio([FromQuery] FiltroScorecardDto filtro, CancellationToken ct) =>
        Ok(await desempeno.ScorecardPropioAsync(filtro, ct));

    /// Scorecard de un agente (AdminEmpresa o Supervisor asignado a la campaña).
    [HttpGet("agentes/{id:guid}/scorecard")]
    [EndpointSummary("Scorecard de un agente")]
    [ProducesResponseType<ScorecardDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ScorecardDto>> DeAgente(Guid id, [FromQuery] FiltroScorecardDto filtro, CancellationToken ct) =>
        Ok(await desempeno.ScorecardAgenteAsync(id, filtro, ct));

    /// Evolución mensual propia del agente (planes con TENDENCIA). Query: campanaId, hasta (YYYY-MM), meses (1 a 12).
    [HttpGet("agentes/me/historial")]
    [EndpointSummary("Mi historial mensual")]
    [ProducesResponseType<HistorialAgenteDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<HistorialAgenteDto>> HistorialPropio([FromQuery] FiltroHistorialDto filtro, CancellationToken ct) =>
        Ok(await desempeno.HistorialPropioAsync(filtro, ct));

    /// Evolución mensual de un agente (AdminEmpresa o Supervisor asignado; planes con TENDENCIA).
    [HttpGet("agentes/{id:guid}/historial")]
    [EndpointSummary("Historial mensual de un agente")]
    [ProducesResponseType<HistorialAgenteDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<HistorialAgenteDto>> HistorialDeAgente(Guid id, [FromQuery] FiltroHistorialDto filtro, CancellationToken ct) =>
        Ok(await desempeno.HistorialAgenteAsync(id, filtro, ct));

    /// Scorecards de los agentes de una campaña, paginados.
    [HttpGet("campanas/{id:guid}/scorecards")]
    [EndpointSummary("Scorecards del equipo")]
    [ProducesResponseType<PaginaDto<ScorecardDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PaginaDto<ScorecardDto>>> DeCampana(Guid id, [FromQuery] FiltroScorecardsCampanaDto filtro, CancellationToken ct) =>
        Ok(await desempeno.ScorecardsCampanaAsync(id, filtro, ct));

    /// Reporte agregado de la campaña (AdminEmpresa, Supervisor asignado o Auditor).
    [HttpGet("reportes/campanas/{id:guid}")]
    [EndpointSummary("Reporte de la campaña")]
    [ProducesResponseType<ReporteCampanaDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ReporteCampanaDto>> Reporte(Guid id, [FromQuery] FiltroReporteDto filtro, CancellationToken ct) =>
        Ok(await desempeno.ReporteCampanaAsync(id, filtro, ct));
}
