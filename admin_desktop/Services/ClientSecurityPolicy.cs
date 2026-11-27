using System.IO;
using System.Text.Json;
namespace AkilliBayatAdmin.Services;

public static class ClientSecurityPolicy
{
    public static bool IsDemo => Environment.GetEnvironmentVariable("AKILLI_BAYAT_DEMO") == "1";
    public static string? Setting(string key)
    {
        // Demo must never fall back to the installed application's connection preferences.
        if (IsDemo) return Environment.GetEnvironmentVariable(key);
        var configured=Environment.GetEnvironmentVariable(key) ?? Environment.GetEnvironmentVariable(key, EnvironmentVariableTarget.User);
        if(!string.IsNullOrWhiteSpace(configured))return configured;
        // App-owned preferences, without changing Windows environment/security settings.
        var file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AkilliBayatAdmin","client-settings.json");
        try
        {
            if(!File.Exists(file)||new FileInfo(file).Length>8192)return null;
            using var json=JsonDocument.Parse(File.ReadAllText(file));
            return json.RootElement.TryGetProperty(key,out var value)&&value.ValueKind==JsonValueKind.String ? value.GetString() : null;
        }
        catch(Exception error) when(error is IOException or UnauthorizedAccessException or JsonException){return null;}
    }
    public static string? ConfiguredApiAddress => Setting("AKILLI_BAYAT_API_URL");
    public static bool LocalDevelopmentEnabled =>
        Setting("AKILLI_BAYAT_ENABLE_LOCAL_DEV") == "1";

    public static Uri ValidateApiAddress(string? configured)
    {
        if (string.IsNullOrWhiteSpace(configured))
            throw new InvalidOperationException("Merkezi API adresi yapılandırılmamış. AKILLI_BAYAT_API_URL değişkenini HTTPS adresiyle tanımlayın.");
        if (!Uri.TryCreate(configured, UriKind.Absolute, out var address) ||
            !string.IsNullOrEmpty(address.UserInfo) || !string.IsNullOrEmpty(address.Query) || !string.IsNullOrEmpty(address.Fragment))
            throw new InvalidOperationException("API adresi geçerli değil.");
        var loopback = address.IsLoopback;
        if (IsDemo && (!loopback || address.Port != 4100 || address.AbsolutePath != "/api/v1/"))
            throw new InvalidOperationException("DEMO yalnız ayrı yerel 4100 portundaki demo sunucusuna bağlanabilir.");
        if (address.Scheme != Uri.UriSchemeHttps &&
            !(LocalDevelopmentEnabled && loopback && address.Scheme == Uri.UriSchemeHttp))
            throw new InvalidOperationException("API bağlantısı HTTPS olmalıdır. HTTP yalnızca açıkça etkinleştirilmiş yerel geliştirme modunda kullanılabilir.");
        return new Uri(address.AbsoluteUri.TrimEnd('/') + "/");
    }
}
