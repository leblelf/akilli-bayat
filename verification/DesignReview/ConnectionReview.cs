using System.Text.Json;
using AkilliBayatAdmin.Services;

internal static partial class Program
{
    private static void VerifyConnectionSettings()
    {
        if (ConnectionSettings.NormalizeServer("https://api.kurum.test").AbsoluteUri != "https://api.kurum.test/api/v1/")
            throw new Exception("Default API path normalization failed.");
        foreach (var address in new[] { "http://api.kurum.test/api/v1/", "https://127.0.0.1/api/v1/", "https://localhost/", "https://user:password@api.kurum.test/", "https://api.kurum.test/?token=x", "https://api.kurum.test/#x", "file:///C:/temp", "https://api.kurum.test/login" })
        {
            try { ConnectionSettings.NormalizeServer(address); throw new Exception("Unsafe server address accepted: " + address); }
            catch (InvalidOperationException) { }
        }
        var merged = ConnectionSettings.MergeSettings("{\"custom-setting\":\"keep-me\",\"AKILLI_BAYAT_ENABLE_LOCAL_DEV\":\"1\"}", "https://api.kurum.test/api/v1/");
        using var json = JsonDocument.Parse(merged);
        if (json.RootElement.GetProperty("custom-setting").GetString() != "keep-me" || json.RootElement.GetProperty("AKILLI_BAYAT_ENABLE_LOCAL_DEV").GetString() != "0")
            throw new Exception("Connection update erased unrelated preferences or left local development enabled.");
        try { ConnectionSettings.MergeSettings("not-json", "https://api.kurum.test/"); throw new Exception("Corrupt settings must not be overwritten."); }
        catch (JsonException) { }
        Console.WriteLine("PASS connection settings: HTTPS, normalized API path, unsafe URL rejection, preserved preferences, corrupt-file refusal (no profile files written).");
    }
}
