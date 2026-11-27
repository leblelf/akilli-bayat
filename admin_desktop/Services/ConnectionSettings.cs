using System.IO;
using System.Text.Json;

namespace AkilliBayatAdmin.Services;

public static class ConnectionSettings
{
    public static bool IsEnvironmentManaged =>
        !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("AKILLI_BAYAT_API_URL")) ||
        !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("AKILLI_BAYAT_API_URL", EnvironmentVariableTarget.User));

    public static Uri NormalizeServer(string value)
    {
        if (!Uri.TryCreate(value.Trim(), UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            uri.IsLoopback || !string.IsNullOrEmpty(uri.UserInfo) || !string.IsNullOrEmpty(uri.Query) || !string.IsNullOrEmpty(uri.Fragment))
            throw new InvalidOperationException("Kurumunuzun HTTPS sunucu adresini girin. HTTP, yerel adres, parola veya sorgu içeren adres kullanılamaz.");
        var path = uri.AbsolutePath.TrimEnd('/');
        if (path.Length == 0) path = "/api/v1";
        if (path is not ("/api/v1" or "/api"))
            throw new InvalidOperationException("API adresi /api/v1/ ile bitmelidir. Örnek: https://kurum-sunucusu/api/v1/");
        return new UriBuilder(uri) { Path = path + "/" }.Uri;
    }

    // Pure transformation is shared with offline regression tests.
    public static string MergeSettings(string? existingJson, string address)
    {
        var uri = NormalizeServer(address);
        var settings = string.IsNullOrWhiteSpace(existingJson) ? new Dictionary<string, string>() :
            JsonSerializer.Deserialize<Dictionary<string, string>>(existingJson) ?? throw new InvalidDataException("Bağlantı ayarları okunamadı.");
        settings["AKILLI_BAYAT_API_URL"] = uri.AbsoluteUri;
        settings["AKILLI_BAYAT_ENABLE_LOCAL_DEV"] = "0";
        return JsonSerializer.Serialize(settings, new JsonSerializerOptions { WriteIndented = true });
    }

    public static void Save(string address)
    {
        if (IsEnvironmentManaged) throw new InvalidOperationException("Sunucu adresi kurumun ortam ayarlarından yönetiliyor. Bilgi işlem birimine başvurun.");
        var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AkilliBayatAdmin");
        var target = Path.Combine(folder, "client-settings.json");
        Directory.CreateDirectory(folder);
        if ((File.GetAttributes(folder) & FileAttributes.ReparsePoint) != 0 ||
            (File.Exists(target) && (File.GetAttributes(target) & FileAttributes.ReparsePoint) != 0))
            throw new IOException("Bağlantı ayarları yönlendirilmiş klasöre veya dosyaya yazılamaz.");
        if (File.Exists(target) && new FileInfo(target).Length > 8192) throw new IOException("Ayar dosyası beklenenden büyük; mevcut dosya korunmuştur.");
        var json = MergeSettings(File.Exists(target) ? File.ReadAllText(target) : null, address);
        var temporary = Path.Combine(folder, "connection-" + Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            File.WriteAllText(temporary, json);
            if (File.Exists(target)) File.Copy(target, target + "." + Guid.NewGuid().ToString("N") + ".bak", false);
            File.Move(temporary, target, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
        // Session files are endpoint-scoped; never remove or migrate them here.
    }
}
