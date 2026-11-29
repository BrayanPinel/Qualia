namespace Qualia.Domain.Servicios;

/// Idiomas de las grabaciones de una campaña, con el código que espera Deepgram en el parámetro language.
/// Lista cerrada: un código fuera de ella se rechaza al guardar la campaña.
public static class IdiomasTranscripcion
{
    public const string Espanol = "es";
    public const string EspanolLatinoamerica = "es-419";
    public const string Ingles = "en";
    public const string PortuguesBrasil = "pt-BR";

    /// Idioma de las campañas creadas sin indicarlo y de las que existían antes de este campo.
    public const string Predeterminado = Espanol;

    public const int LongitudMaxima = 10;

    public static IReadOnlyList<string> Todos { get; } = [Espanol, EspanolLatinoamerica, Ingles, PortuguesBrasil];

    public static bool EsValido(string? codigo) => codigo is not null && Todos.Contains(codigo);
}
