using FluentValidation;
using Qualia.Application.Common.Models;
using Qualia.Domain.Suscripciones;

namespace Qualia.Application.Features.Desempeno.Dtos;

public sealed record ScorecardDto(
    Guid EmpresaId,
    Guid AgenteId,
    Guid CampanaId,
    string Periodo,
    int LlamadasEvaluadas,
    int LlamadasConfirmadas,
    int LlamadasElegibles,
    bool MuestraSuficiente,
    decimal? PuntajePromedio,
    decimal? Tendencia,
    decimal? PromedioCampana,
    int CriticosFallidos,
    IReadOnlyList<PromedioCriterioDto> Criterios);

public sealed record PromedioCriterioDto(Guid RubricaId, int Version, Guid CriterioId, string Nombre, decimal Promedio, int Cantidad);

public sealed record ReporteCampanaDto(
    Guid EmpresaId,
    Guid CampanaId,
    string Periodo,
    int LlamadasElegibles,
    bool MuestraSuficiente,
    decimal? Promedio,
    int CriticosFallidos);

/// Evolución mensual de un agente en una campaña (función TENDENCIA). Meses del más antiguo al más reciente.
public sealed record HistorialAgenteDto(Guid EmpresaId, Guid AgenteId, Guid CampanaId, IReadOnlyList<MesHistorialDto> Meses);

/// Un mes del historial. Los promedios son null sin muestra suficiente; promedioCampana, también sin COMPARACION_CAMPANAS.
public sealed record MesHistorialDto(string Periodo, int LlamadasElegibles, bool MuestraSuficiente, decimal? PuntajePromedio, decimal? PromedioCampana);

/// Query del historial: campaña, último mes (por defecto el mes UTC en curso) y cantidad de meses (1 a 12, por defecto 6).
public sealed class FiltroHistorialDto
{
    public const int MesesPredeterminados = 6;
    public const int MesesMaximos = 12;

    public Guid? CampanaId { get; set; }
    public string? Hasta { get; set; }
    public int? Meses { get; set; }
}

/// Query de los scorecards individuales. Sin periodo se usa el mes UTC en curso.
public sealed class FiltroScorecardDto
{
    public Guid? CampanaId { get; set; }
    public string? Periodo { get; set; }
}

/// Query de los scorecards de una campaña (paginados por agente).
public sealed class FiltroScorecardsCampanaDto : PaginacionDto
{
    public string? Periodo { get; set; }
}

/// Query del reporte agregado de una campaña.
public sealed class FiltroReporteDto
{
    public string? Periodo { get; set; }
}

internal static class ReglasPeriodo
{
    public const string Mensaje = "El periodo debe tener el formato YYYY-MM.";

    public static bool EsValido(string? periodo) => periodo is null || PeriodoMensual.TryParse(periodo, out _);
}

public sealed class FiltroScorecardValidator : AbstractValidator<FiltroScorecardDto>
{
    public FiltroScorecardValidator()
    {
        RuleFor(x => x.CampanaId).NotEmpty().WithMessage("La campaña es obligatoria.");
        RuleFor(x => x.Periodo).Must(ReglasPeriodo.EsValido).WithMessage(ReglasPeriodo.Mensaje);
    }
}

public sealed class FiltroHistorialValidator : AbstractValidator<FiltroHistorialDto>
{
    public FiltroHistorialValidator()
    {
        RuleFor(x => x.CampanaId).NotEmpty().WithMessage("La campaña es obligatoria.");
        RuleFor(x => x.Hasta).Must(ReglasPeriodo.EsValido).WithMessage(ReglasPeriodo.Mensaje);
        RuleFor(x => x.Meses)
            .InclusiveBetween(1, FiltroHistorialDto.MesesMaximos)
            .When(x => x.Meses is not null)
            .WithMessage($"Los meses deben estar entre 1 y {FiltroHistorialDto.MesesMaximos}.");
    }
}

public sealed class FiltroScorecardsCampanaValidator : AbstractValidator<FiltroScorecardsCampanaDto>
{
    public FiltroScorecardsCampanaValidator()
    {
        Include(new PaginacionDtoValidator());
        RuleFor(x => x.Periodo).Must(ReglasPeriodo.EsValido).WithMessage(ReglasPeriodo.Mensaje);
    }
}

public sealed class FiltroReporteValidator : AbstractValidator<FiltroReporteDto>
{
    public FiltroReporteValidator()
    {
        RuleFor(x => x.Periodo).Must(ReglasPeriodo.EsValido).WithMessage(ReglasPeriodo.Mensaje);
    }
}
