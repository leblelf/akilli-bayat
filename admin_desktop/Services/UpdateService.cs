using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using System.Text.RegularExpressions;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.Services;

/// <summary>Fail-closed updater. The signed installer is the security boundary, not its release description.</summary>
public sealed class UpdateService : IDisposable
{
    private const string TrustedRepository = "leblelf/akilli-bayat";
    private const long MaximumBytes = 512L * 1024 * 1024;
    private readonly HttpClient _http = new(new HttpClientHandler { AllowAutoRedirect = false })
        { BaseAddress = new Uri("https://api.github.com/"), Timeout = TimeSpan.FromMinutes(15) };
    private readonly JsonSerializerOptions _json = new() { PropertyNameCaseInsensitive = true };
    private FileStream? _installerLock;

    public UpdateService()
    {
        _http.DefaultRequestHeaders.UserAgent.ParseAdd($"AkilliBayatAdmin/{CurrentVersion}");
        _http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        _http.DefaultRequestHeaders.TryAddWithoutValidation("X-GitHub-Api-Version", "2022-11-28");
    }
    public string Repository => TrustedRepository;
    public string LastCheckMessage { get; private set; } = "Güncellemeler denetlenmedi";
    public string CurrentVersion => Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "0.0.0";

    public async Task<UpdateInfo?> CheckAsync(CancellationToken cancellationToken = default)
    {
        using var response = await _http.GetAsync($"repos/{Repository}/releases/latest", cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        { LastCheckMessage = "Henüz yayınlanmış bir sürüm bulunmuyor"; return null; }
        response.EnsureSuccessStatusCode();
        var release = await response.Content.ReadFromJsonAsync<GitHubRelease>(_json, cancellationToken)
            ?? throw new InvalidOperationException("Sürüm bilgisi okunamadı.");
        if (release.Draft || release.Prerelease)
        { LastCheckMessage = "Kararlı bir sürüm bulunmuyor"; return null; }
        if (!Regex.IsMatch(release.TagName, @"^v?\d+\.\d+\.\d+$", RegexOptions.CultureInvariant) ||
            !Version.TryParse(release.TagName.TrimStart('v'), out var latest))
            throw new InvalidOperationException("Sürüm etiketi geçersiz.");
        if (Version.TryParse(CurrentVersion, out var current) && latest <= current)
        { LastCheckMessage = $"Sürüm {CurrentVersion} • Güncel"; return null; }
        var names = new[] { $"AkilliBayatAdminSetup-{latest.ToString(3)}.exe", $"AkilliBayatAdmin-Guncelleme-{latest.ToString(3)}.exe", "AkilliBayatAdminSetup.exe" };
        var asset = names.Select(name => release.Assets.FirstOrDefault(a => a.Name == name && a.State == "uploaded"))
            .FirstOrDefault(a => a is not null) ?? throw new InvalidOperationException("Yeni sürümde Windows kurulum dosyası bulunmuyor.");
        ValidateAssetAddress(asset.DownloadUrl, release.TagName, asset.Name);
        var digest = asset.Digest.StartsWith("sha256:", StringComparison.OrdinalIgnoreCase) ? asset.Digest[7..] : asset.Digest;
        ValidateDigestAndSize(digest, asset.Size);
        LastCheckMessage = $"Yeni sürüm {latest.ToString(3)} hazır";
        return new UpdateInfo { Version = latest.ToString(3), DownloadUrl = asset.DownloadUrl, FileName = asset.Name,
            FileSize = asset.Size, Sha256 = digest, ReleaseNotes = release.Body,
            ReleasePageUrl = $"https://github.com/{Repository}/releases/tag/{release.TagName}" };
    }

    internal static void ValidateAssetAddress(string address, string tag, string name)
    {
        if (!Regex.IsMatch(tag, @"^v?\d+\.\d+\.\d+$", RegexOptions.CultureInvariant) ||
            string.IsNullOrWhiteSpace(name) || Path.GetFileName(name) != name || name.Contains('\\') ||
            !name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ||
            !Uri.TryCreate(address, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            !uri.IsDefaultPort || uri.Host != "github.com" || uri.UserInfo.Length > 0 || uri.Query.Length > 0 || uri.Fragment.Length > 0 ||
            uri.AbsolutePath != $"/{TrustedRepository}/releases/download/{Uri.EscapeDataString(tag)}/{Uri.EscapeDataString(name)}")
            throw new InvalidOperationException("Güncelleme bağlantısı güvenilir depo ve sürüm yoluyla eşleşmiyor.");
    }
    private static void ValidateDigestAndSize(string digest, long size)
    {
        if (!Regex.IsMatch(digest, @"\A[0-9a-fA-F]{64}\z") || size <= 0 || size > MaximumBytes)
            throw new InvalidDataException("Güncellemenin zorunlu SHA-256 özeti veya dosya boyutu geçersiz.");
    }
    public async Task DownloadAndInstallAsync(UpdateInfo update, IProgress<double>? progress = null, CancellationToken cancellationToken = default)
    {
        // Trust must be provisioned by the deployment owner, never obtained from the same release being verified.
        var signer = Environment.GetEnvironmentVariable("AKILLI_BAYAT_UPDATE_SIGNER_SHA256") ?? "";
        if (!Regex.IsMatch(signer, @"\A[0-9a-fA-F]{64}\z"))
            throw new InvalidOperationException("Güvenilir yayıncı sertifikası yapılandırılmadı. İmzalı sürüm ve yayıncı SHA-256 parmak izi olmadan otomatik kurulum yapılamaz.");
        var uri = new Uri(update.DownloadUrl, UriKind.Absolute);
        var parts = uri.AbsolutePath.Split('/');
        ValidateAssetAddress(update.DownloadUrl, parts.Length == 7 ? parts[5] : "", update.FileName);
        ValidateDigestAndSize(update.Sha256, update.FileSize);
        var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AkilliBayatAdmin", "updates");
        Directory.CreateDirectory(root);
        if ((File.GetAttributes(root) & FileAttributes.ReparsePoint) != 0) throw new IOException("Güncelleme klasörü yönlendirme içeremez.");
        SecureTokenStore.RestrictToCurrentUser(root);
        var stage = Path.Combine(root, Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        SecureTokenStore.RestrictToCurrentUser(stage);
        var target = Path.Combine(stage, "installer.exe");
        try
        {
            using var response = await GetAssetAsync(uri, cancellationToken);
            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength is long length && length != update.FileSize)
                throw new InvalidDataException("Güncelleme boyutu sürüm kaydıyla eşleşmiyor.");
            await using (var input = await response.Content.ReadAsStreamAsync(cancellationToken))
            await using (var output = new FileStream(target, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true))
            {
                var buffer = new byte[81920]; long downloaded = 0; int count;
                while ((count = await input.ReadAsync(buffer, cancellationToken)) > 0)
                {
                    downloaded += count;
                    if (downloaded > update.FileSize || downloaded > MaximumBytes) throw new InvalidDataException("Güncelleme boyut sınırını aştı.");
                    await output.WriteAsync(buffer.AsMemory(0, count), cancellationToken);
                    progress?.Report(downloaded * 100d / update.FileSize);
                }
                if (downloaded != update.FileSize) throw new InvalidDataException("Güncelleme eksik indirildi.");
            }
            _installerLock?.Dispose();
            // Keep the same verified file locked against write/delete until the installer has loaded.
            _installerLock = new FileStream(target, FileMode.Open, FileAccess.Read, FileShare.Read);
            var actual = Convert.ToHexString(await SHA256.HashDataAsync(_installerLock, cancellationToken));
            if (!CryptographicOperations.FixedTimeEquals(Convert.FromHexString(actual), Convert.FromHexString(update.Sha256)))
                throw new InvalidDataException("Güncelleme SHA-256 doğrulaması başarısız.");
            VerifyAuthenticode(target, signer);
            _ = Process.Start(new ProcessStartInfo { FileName = target, UseShellExecute = true, WorkingDirectory = stage,
                Arguments = "/SILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /RESTARTAPPLICATIONS" })
                ?? throw new InvalidOperationException("İmzalı güncelleme başlatılamadı.");
        }
        catch
        {
            _installerLock?.Dispose(); _installerLock = null;
            if (File.Exists(target)) File.Delete(target);
            if (Directory.Exists(stage)) Directory.Delete(stage); // Exact, freshly-created, non-recursive target only.
            throw;
        }
    }
    private async Task<HttpResponseMessage> GetAssetAsync(Uri address, CancellationToken token)
    {
        for (var redirects = 0; redirects < 5; redirects++)
        {
            var response = await _http.GetAsync(address, HttpCompletionOption.ResponseHeadersRead, token);
            if ((int)response.StatusCode is not (301 or 302 or 303 or 307 or 308)) return response;
            var location = response.Headers.Location; response.Dispose();
            if (location is null) throw new InvalidDataException("Geçersiz indirme yönlendirmesi.");
            address = location.IsAbsoluteUri ? location : new Uri(address, location);
            if (address.Scheme != "https" || !address.IsDefaultPort || address.UserInfo.Length > 0 ||
                address.Host is not ("release-assets.githubusercontent.com" or "objects.githubusercontent.com" or "github-releases.githubusercontent.com"))
                throw new InvalidDataException("Güvenilmeyen indirme yönlendirmesi engellendi.");
        }
        throw new InvalidDataException("Çok fazla güncelleme yönlendirmesi.");
    }
    private static void VerifyAuthenticode(string path, string expectedSigner)
    {
        var file = new WinTrustFileInfo { Size = (uint)Marshal.SizeOf<WinTrustFileInfo>(), FilePath = path };
        var pointer = Marshal.AllocHGlobal(Marshal.SizeOf<WinTrustFileInfo>());
        try
        {
            Marshal.StructureToPtr(file, pointer, false);
            var data = new WinTrustData { Size = (uint)Marshal.SizeOf<WinTrustData>(), UiChoice = 2,
                RevocationChecks = 1, UnionChoice = 1, FileInfo = pointer, ProviderFlags = 0x80 };
            var action = new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE");
            if (WinVerifyTrust(new IntPtr(-1), ref action, ref data) != 0)
                throw new InvalidDataException("Güncelleme yayıncı imzası veya sertifika zinciri doğrulanamadı.");
            using var certificate = new X509Certificate2(X509Certificate.CreateFromSignedFile(path));
            if (!certificate.GetCertHashString(HashAlgorithmName.SHA256).Equals(expectedSigner, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Güncelleme güvenilir yayıncı sertifikasıyla imzalanmamış.");
        }
        finally { Marshal.DestroyStructure<WinTrustFileInfo>(pointer); Marshal.FreeHGlobal(pointer); }
    }
    [DllImport("wintrust.dll", ExactSpelling = true, CharSet = CharSet.Unicode)]
    private static extern int WinVerifyTrust(IntPtr window, ref Guid action, ref WinTrustData data);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WinTrustFileInfo { public uint Size; [MarshalAs(UnmanagedType.LPWStr)] public string FilePath; public IntPtr File; public IntPtr KnownSubject; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WinTrustData { public uint Size; public IntPtr PolicyCallback; public IntPtr SipClient; public uint UiChoice; public uint RevocationChecks; public uint UnionChoice; public IntPtr FileInfo; public uint StateAction; public IntPtr StateData; public IntPtr UrlReference; public uint ProviderFlags; public uint UiContext; }
    public void Dispose() { _installerLock?.Dispose(); _http.Dispose(); }
    private sealed class GitHubRelease
    {
        [System.Text.Json.Serialization.JsonPropertyName("tag_name")] public string TagName { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("body")] public string Body { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("draft")] public bool Draft { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("prerelease")] public bool Prerelease { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("assets")] public List<GitHubAsset> Assets { get; set; } = [];
    }
    private sealed class GitHubAsset
    {
        [System.Text.Json.Serialization.JsonPropertyName("name")] public string Name { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("browser_download_url")] public string DownloadUrl { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("size")] public long Size { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("digest")] public string Digest { get; set; } = "";
        [System.Text.Json.Serialization.JsonPropertyName("state")] public string State { get; set; } = "";
    }
}
