using System.Security.Cryptography;
using System.Text;
using System.IO;

namespace AkilliBayatAdmin.Services;

public sealed class SecureTokenStore
{
    private readonly string _directory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AkilliBayatAdmin");
    private string TokenFile => Path.Combine(_directory, "session.dat");

    public void Save(string accessToken, string refreshToken)
    {
        Directory.CreateDirectory(_directory);
        var plain = Encoding.UTF8.GetBytes($"{accessToken}\n{refreshToken}");
        var encrypted = ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser);
        File.WriteAllBytes(TokenFile, encrypted);
    }

    public (string Access, string Refresh)? Load()
    {
        if (!File.Exists(TokenFile)) return null;
        try
        {
            var encrypted = File.ReadAllBytes(TokenFile);
            var plain = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            var values = Encoding.UTF8.GetString(plain).Split('\n', 2);
            return values.Length == 2 ? (values[0], values[1]) : null;
        }
        catch { Clear(); return null; }
    }

    public void Clear()
    {
        if (File.Exists(TokenFile)) File.Delete(TokenFile);
    }
}
