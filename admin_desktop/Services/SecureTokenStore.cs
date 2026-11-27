using System.IO;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;

namespace AkilliBayatAdmin.Services;

/// <summary>Oturum DPAPI CurrentUser ve API adresine bağlı ayrı bir dosyayla saklanır.</summary>
public sealed class SecureTokenStore
{
    private readonly string _directory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AkilliBayatAdmin", "sessions");
    private readonly string _scope;
    private readonly byte[] _entropy;
    private string TokenFile => Path.Combine(_directory, "session-" + _scope + ".dat");

    public SecureTokenStore(string endpoint = "unconfigured")
    {
        _entropy = SHA256.HashData(Encoding.UTF8.GetBytes(endpoint));
        _scope = Convert.ToHexString(_entropy)[..24];
    }

    public void Save(string accessToken, string refreshToken)
    {
        Directory.CreateDirectory(_directory);
        RestrictToCurrentUser(_directory);
        var plain = JsonSerializer.SerializeToUtf8Bytes(new SessionTokens(accessToken, refreshToken));
        var encrypted = ProtectedData.Protect(plain, _entropy, DataProtectionScope.CurrentUser);
        CryptographicOperations.ZeroMemory(plain);
        var temporary = TokenFile + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(temporary, encrypted);
            File.Move(temporary, TokenFile, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    public (string Access, string Refresh)? Load()
    {
        if (!File.Exists(TokenFile)) return null;
        byte[]? plain = null;
        try
        {
            plain = ProtectedData.Unprotect(File.ReadAllBytes(TokenFile), _entropy, DataProtectionScope.CurrentUser);
            var value = JsonSerializer.Deserialize<SessionTokens>(plain);
            return value is null || string.IsNullOrWhiteSpace(value.Refresh)
                ? null : (value.Access, value.Refresh);
        }
        catch (Exception error) when (error is IOException or CryptographicException or JsonException or UnauthorizedAccessException)
        { return null; }
        finally { if (plain is not null) CryptographicOperations.ZeroMemory(plain); }
    }

    public void Clear() { if (File.Exists(TokenFile)) File.Delete(TokenFile); }

    internal static void RestrictToCurrentUser(string directory)
    {
        var sid = WindowsIdentity.GetCurrent().User
            ?? throw new InvalidOperationException("Windows kullanıcı kimliği alınamadı.");
        var security = new DirectorySecurity();
        security.SetOwner(sid);
        security.SetAccessRuleProtection(true, false);
        security.AddAccessRule(new FileSystemAccessRule(sid, FileSystemRights.FullControl,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit,
            PropagationFlags.None, AccessControlType.Allow));
        new DirectoryInfo(directory).SetAccessControl(security);
    }

    private sealed record SessionTokens(string Access, string Refresh);
}
