using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Qualia.Application.Common.Errores;
using Qualia.Application.Common.Interfaces;
using Qualia.Application.Features.Llamadas.Dtos;
using Qualia.Application.Features.Procesamiento;
using Qualia.Domain.Entidades;
using Qualia.Domain.Enums;

namespace Qualia.Application.Features.Llamadas;

/// Reglas comunes para dar de alta una llamada con su grabación, sin importar quién la envía.
/// No sabe de roles ni de usuarios: cada canal de entrada (carga manual, ingesta desde una central)
/// decide antes quién puede registrar en esa campaña y luego delega aquí.
/// La empresa sale de la campaña, que ya se leyó con el filtro global de la empresa en contexto.
/// La llamada nace Disponible con la rúbrica publicada vigente fijada (RN-07); desde ahí
/// el despachador automático la encola igual que una llamada precargada.
public sealed class RegistradorLlamada(
    IQualiaDbContext db,
    IMedidorDuracionAudio medidor,
    IGuardadoAudio guardado,
    IRegistroAuditoria auditoria,
    ISenalProcesamiento senal,
    TimeProvider reloj,
    ILogger<RegistradorLlamada> logger)
{
    public const long TamanoMaximoBytes = 25 * 1024 * 1024;

    /// Límite práctico del proveedor de evaluación (Groq gratuito) y del reproductor de demostración.
    public const decimal DuracionMaximaSeg = 1800m;

    public static readonly string[] ExtensionesPermitidas = [".ogg", ".opus", ".mp3", ".wav", ".m4a"];

    public async Task<LlamadaDto> RegistrarAsync(Campana campana, NuevaLlamada datos, CancellationToken ct)
    {
        if (!campana.Activo)
        {
            throw ExcepcionNegocio.Conflicto("CAMPANA_INACTIVA", "La campaña está inactiva.");
        }

        var rubrica = await db.Rubricas.AsNoTracking()
            .Where(r => r.CampanaId == campana.Id && r.Estado == EstadoRubrica.Activa)
            .Select(r => new { r.Id, r.Version })
            .FirstOrDefaultAsync(ct)
            ?? throw ExcepcionNegocio.Conflicto("RUBRICA_SIN_PUBLICAR", "La campaña no tiene una rúbrica publicada.");

        var agenteValido = await db.Usuarios.AnyAsync(
            u => u.Id == datos.AgenteId && u.Rol == RolEmpresa.Agente && u.Activo, ct);
        if (!agenteValido || !await EstaAsignadoAsync(datos.AgenteId, campana.Id, ct))
        {
            throw ErrorCampo("agenteId", "El agente debe existir, estar activo y asignado a la campaña.");
        }

        var audio = await LeerAudioAsync(datos.Contenido, ct);
        var extension = Path.GetExtension(datos.NombreArchivo).ToLowerInvariant();
        var duracion = medidor.Medir(audio, extension);
        if (duracion is not > 0m)
        {
            throw ErrorCampo("audio", "No se pudo leer la duración del audio; verifique que el archivo no esté dañado.");
        }

        if (duracion > DuracionMaximaSeg)
        {
            throw ErrorCampo("audio", $"La grabación no puede durar más de {DuracionMaximaSeg / 60m:0} minutos.");
        }

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var llamada = new Llamada
        {
            EmpresaId = campana.EmpresaId,
            RubricaId = rubrica.Id,
            AgenteId = datos.AgenteId,
            DuracionSeg = Math.Round(duracion.Value, 2, MidpointRounding.AwayFromZero),
            FechaLlamada = datos.FechaLlamada?.ToUniversalTime() ?? ahora,
            FechaRegistro = ahora,
            Estado = EstadoLlamada.Disponible,
        };
        llamada.ArchivoRuta = $"cargas/{campana.EmpresaId}/{llamada.Id}{extension}";

        using (var flujo = new MemoryStream(audio, writable: false))
        {
            await guardado.GuardarAsync(llamada.ArchivoRuta, flujo, ct);
        }

        db.Llamadas.Add(llamada);
        await auditoria.RegistrarAsync(campana.EmpresaId, datos.ActorId, datos.AccionAuditoria, "Llamada", llamada.Id,
            despues: new { CampanaId = campana.Id, llamada.AgenteId, llamada.RubricaId, llamada.DuracionSeg, Formato = extension },
            cancellationToken: ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            // Sin fila no hay quien referencie el archivo: se borra para no dejar huérfanos.
            await guardado.EliminarAsync(llamada.ArchivoRuta, CancellationToken.None);
            throw;
        }

        senal.Notificar();
        logger.LogInformation("Llamada {LlamadaId} registrada por {Accion} ({Duracion} s, {Formato})",
            llamada.Id, datos.AccionAuditoria, llamada.DuracionSeg, extension);

        return new LlamadaDto(llamada.Id, llamada.EmpresaId, campana.Id, llamada.AgenteId, rubrica.Id, rubrica.Version,
            llamada.DuracionSeg, llamada.Estado, llamada.FechaLlamada, MotivoFallo: null, RequiereRevision: null);
    }

    /// También la usa la carga manual para comprobar que el supervisor pertenece a la campaña.
    public Task<bool> EstaAsignadoAsync(Guid usuarioId, Guid campanaId, CancellationToken ct) =>
        db.UsuariosCampana.AnyAsync(uc => uc.UsuarioId == usuarioId && uc.CampanaId == campanaId, ct);

    /// Se lee con tope para no cargar en memoria más de lo permitido aunque el cliente mienta en el tamaño.
    private static async Task<byte[]> LeerAudioAsync(Stream contenido, CancellationToken ct)
    {
        using var memoria = new MemoryStream();
        var bufer = new byte[81920];
        int leidos;
        while ((leidos = await contenido.ReadAsync(bufer, ct)) > 0)
        {
            if (memoria.Length + leidos > TamanoMaximoBytes)
            {
                throw ErrorCampo("audio", $"El archivo no puede superar {TamanoMaximoBytes / (1024 * 1024)} MB.");
            }

            memoria.Write(bufer, 0, leidos);
        }

        if (memoria.Length == 0)
        {
            throw ErrorCampo("audio", "El archivo de audio está vacío.");
        }

        return memoria.ToArray();
    }

    private static ExcepcionNegocio ErrorCampo(string campo, string mensaje) =>
        ExcepcionNegocio.Validacion(new Dictionary<string, string[]> { [campo] = [mensaje] });
}

/// Datos de la llamada nueva, ya separados de HTTP y del canal que la envía.
/// ActorId es el usuario que la registra, o null cuando la envía un sistema externo.
/// AccionAuditoria distingue el canal en la bitácora (por ejemplo "CargarLlamada").
public sealed record NuevaLlamada(
    Guid AgenteId,
    DateTime? FechaLlamada,
    string NombreArchivo,
    Stream Contenido,
    Guid? ActorId,
    string AccionAuditoria);
