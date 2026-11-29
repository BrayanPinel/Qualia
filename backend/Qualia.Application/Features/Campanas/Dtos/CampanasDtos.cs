using Qualia.Domain.Enums;

namespace Qualia.Application.Features.Campanas.Dtos;

// ---------------------------- Entrada ----------------------------
// Las propiedades son anulables para que un campo ausente se informe como error de validación
// en lugar de tomar un valor por defecto silencioso.

/// GuardarCampanaDto { nombre, activa, idioma? }.
/// idioma es opcional: al crear, si falta se usa "es"; al editar, si falta se conserva el actual.
public sealed class GuardarCampanaDto
{
    public string? Nombre { get; set; }
    public bool? Activa { get; set; }
    public string? Idioma { get; set; }
}

/// CrearRubricaDto { nombre, criterios[] } — también se usa en PUT /api/empresas/{empresaId}/rubricas/{id}.
public sealed class CrearRubricaDto
{
    public string? Nombre { get; set; }
    public List<CriterioEntradaDto>? Criterios { get; set; }
}

public sealed class CriterioEntradaDto
{
    public string? Nombre { get; set; }
    public string? Descripcion { get; set; }
    public decimal? Peso { get; set; }
    public bool? EsCritico { get; set; }
    public decimal? UmbralCumplimiento { get; set; }
}

// ---------------------------- Salida ----------------------------

/// idioma: código de las grabaciones que se envía a Deepgram (es, es-419, en, pt-BR).
public sealed record CampanaDto(Guid Id, Guid EmpresaId, string Nombre, bool Activa, Guid? RubricaActivaId, string Idioma);

/// Usuario asignado a una campaña. Nunca incluye el hash de la contraseña.
public sealed record UsuarioDto(Guid Id, Guid EmpresaId, string Nombre, string Email, RolEmpresa Rol, bool Activo);

public sealed record RubricaDto(
    Guid Id,
    Guid EmpresaId,
    Guid CampanaId,
    string Nombre,
    int Version,
    EstadoRubrica Estado,
    IReadOnlyList<CriterioDto> Criterios);

public sealed record CriterioDto(
    Guid Id,
    string Nombre,
    string Descripcion,
    decimal Peso,
    bool EsCritico,
    decimal UmbralCumplimiento);
