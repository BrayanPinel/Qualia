using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Qualia.Application.Common.Errores;
using Qualia.Application.Common.Interfaces;
using Qualia.Application.Common.Seguridad;
using Qualia.Application.Features.Llamadas.Dtos;
using Qualia.Application.Features.Procesamiento;
using Qualia.Domain.Enums;

namespace Qualia.Application.Features.Llamadas;

/// POST /api/empresas/{empresaId}/llamadas — la empresa sube una grabación propia
/// (por ejemplo un audio de WhatsApp) para una campaña y un agente.
/// Solo responde si Procesamiento:CargaManualHabilitada es true.
/// Aquí solo vive lo propio de la carga manual (interruptor, rol y asignación del supervisor);
/// el alta de la llamada la hace RegistradorLlamada, que comparten todos los canales de entrada.
public sealed class CargarLlamada(
    IQualiaDbContext db,
    IUsuarioActual usuarioActual,
    IValidator<CargarLlamadaSolicitud> validador,
    RegistradorLlamada registrador,
    IOptions<OpcionesProcesamiento> opciones)
{
    public async Task<LlamadaDto> EjecutarAsync(CargarLlamadaSolicitud solicitud, CancellationToken ct)
    {
        if (!opciones.Value.CargaManualHabilitada)
        {
            throw ExcepcionNegocio.Prohibido("CARGA_MANUAL_DESHABILITADA", "La carga manual de llamadas no está habilitada.");
        }

        var usuario = usuarioActual.RequerirRol(RolEmpresa.AdminEmpresa, RolEmpresa.Supervisor);
        await validador.ValidarOLanzarAsync(solicitud, ct);

        var campana = await db.Campanas.AsNoTracking().FirstOrDefaultAsync(c => c.Id == solicitud.CampanaId, ct)
            ?? throw ExcepcionNegocio.NoEncontrado("CAMPANA_NO_ENCONTRADA", "La campaña no existe.");

        if (usuario.Rol == RolEmpresa.Supervisor && !await registrador.EstaAsignadoAsync(usuario.UsuarioId, campana.Id, ct))
        {
            throw ExcepcionNegocio.Prohibido("CAMPANA_NO_ASIGNADA", "No está asignado a esta campaña.");
        }

        return await registrador.RegistrarAsync(campana,
            new NuevaLlamada(solicitud.AgenteId, solicitud.FechaLlamada, solicitud.NombreArchivo, solicitud.Contenido,
                ActorId: usuario.UsuarioId, AccionAuditoria: "CargarLlamada"),
            ct);
    }
}

/// Datos de la carga ya separados de HTTP: el controlador entrega el flujo del archivo.
public sealed record CargarLlamadaSolicitud(
    Guid CampanaId,
    Guid AgenteId,
    DateTime? FechaLlamada,
    string NombreArchivo,
    Stream Contenido);
