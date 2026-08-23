using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.Services;

public sealed partial class UpdateService
{
    private const string DefaultRepository = "leblelf/akilli-bayat";
    private readonly HttpClient _http;
    private readonly JsonSerializerOptions _json = new() { PropertyNameCaseInsensitive = true };

    public UpdateService()
    {
        Repository = Environment.GetEnvironmentVariable("AKILLI_BAYAT_GITHUB_REPOSITORY")
            ?? DefaultRepository;
        var apiUrl = Environment.GetEnvironmentVariable("AKILLI_BAYAT_GITHUB_API_URL")
            ?? "https://api.github.com/";

        _http = new HttpClient
        {
            BaseAddress = new Uri(apiUrl.EndsWith('/') ? apiUrl : apiUrl + "/"),
            Timeout = TimeSpan.FromMinutes(30),
        };
        _http.DefaultRequestHeaders.UserAgent.ParseAdd($"AkilliBayatAdmin/{CurrentVersion}");
        _http.DefaultRequestHeaders.Accept.Add(
            new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        _http.DefaultRequestHeaders.TryAddWithoutValidation("X-GitHub-Api-Version", "2022-11-28");
    }

    public string Repository { get; }

    public string LastCheckMessage { get; private set; } = "GitHub güncellemeleri denetlenmedi";

    public string CurrentVersion =>
        Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "0.0.0";

    public async Task<UpdateInfo?> CheckAsync(CancellationToken cancellationToken = default)
    {
        using var response = await _http.GetAsync(
            $"repos/{Repository}/releases/latest", cancellationToken);

        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            LastCheckMessage = "GitHub'da henüz yayınlanmış bir sürüm bulunmuyor";
            return null;
        }

        response.EnsureSuccessStatusCode();
        var release = await response.Content.ReadFromJsonAsync<GitHubRelease>(_json, cancellationToken)
            ?? throw new InvalidOperationException("GitHub sürüm bilgisi okunamadı.");

        if (release.Draft || release.Prerelease)
        {
            LastCheckMessage = "Kararlı bir GitHub sürümü bulunmuyor";
            return null;
        }

        var versionText = ExtractVersion(release.TagName);
        if (!Version.TryParse(versionText, out var latest))
            throw new InvalidOperationException(
                $"GitHub sürüm etiketi geçersiz: {release.TagName}. Örnek etiket: v2.1.0");

        if (!Version.TryParse(CurrentVersion, out var current) || latest <= current)
        {
            LastCheckMessage = $"Sürüm {CurrentVersion} • GitHub'a göre güncel";
            return null;
        }

        var asset = SelectInstallerAsset(release.Assets, latest)
            ?? throw new InvalidOperationException(
                "Yeni sürüm bulundu ancak Windows kurulum dosyası yok. " +
                "Release içine AkilliBayatAdminSetup.exe adlı dosyayı ekleyin.");

        if (!Uri.TryCreate(asset.DownloadUrl, UriKind.Absolute, out var downloadUri) ||
            !string.Equals(downloadUri.Host, "github.com", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("GitHub indirme bağlantısı güvenlik denetiminden geçemedi.");

        LastCheckMessage = $"Yeni sürüm {latest.ToString(3)} GitHub'da hazır";
        return new UpdateInfo
        {
            Version = latest.ToString(3),
            DownloadUrl = asset.DownloadUrl,
            FileName = asset.Name,
            FileSize = asset.Size,
            Sha256 = NormalizeDigest(asset.Digest),
            ReleaseNotes = string.IsNullOrWhiteSpace(release.Body)
                ? "Bu sürüm için açıklama eklenmemiş."
                : release.Body.Trim(),
            ReleasePageUrl = release.HtmlUrl,
            Mandatory = false,
        };
    }

    public async Task DownloadAndInstallAsync(
        UpdateInfo update,
        IProgress<double>? progress = null,
        CancellationToken cancellationToken = default)
    {
        var safeName = Path.GetFileName(update.FileName);
        if (string.IsNullOrWhiteSpace(safeName) ||
            !safeName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            safeName = $"AkilliBayatAdminSetup-{update.Version}.exe";

        var target = Path.Combine(Path.GetTempPath(), safeName);
        var partial = target + ".partial";

        try
        {
            using var response = await _http.GetAsync(
                update.DownloadUrl, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            response.EnsureSuccessStatusCode();

            var totalBytes = response.Content.Headers.ContentLength ?? update.FileSize;
            await using (var input = await response.Content.ReadAsStreamAsync(cancellationToken))
            await using (var output = new FileStream(
                partial, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true))
            {
                var buffer = new byte[81920];
                long downloaded = 0;
                int count;
                while ((count = await input.ReadAsync(buffer, cancellationToken)) > 0)
                {
                    await output.WriteAsync(buffer.AsMemory(0, count), cancellationToken);
                    downloaded += count;
                    if (totalBytes > 0)
                        progress?.Report(downloaded * 100d / totalBytes);
                }
            }

            if (!string.IsNullOrWhiteSpace(update.Sha256))
            {
                await using var file = File.OpenRead(partial);
                var actualHash = Convert.ToHexString(await SHA256.HashDataAsync(file, cancellationToken));
                if (!actualHash.Equals(update.Sha256, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException(
                        "İndirilen güncellemenin SHA-256 doğrulaması başarısız oldu.");
            }

            File.Move(partial, target, true);
            _ = Process.Start(new ProcessStartInfo
            {
                FileName = target,
                Arguments = "/SILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /RESTARTAPPLICATIONS",
                WorkingDirectory = Path.GetDirectoryName(target),
                UseShellExecute = true,
            }) ?? throw new InvalidOperationException("Güncelleme kurulumu başlatılamadı.");
        }
        catch
        {
            if (File.Exists(partial)) File.Delete(partial);
            throw;
        }
    }

    private static GitHubAsset? SelectInstallerAsset(IEnumerable<GitHubAsset> assets, Version version)
    {
        var exeAssets = assets
            .Where(asset => asset.State.Equals("uploaded", StringComparison.OrdinalIgnoreCase) &&
                            asset.Name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            .ToList();
        var versionText = version.ToString(3);

        return exeAssets.FirstOrDefault(asset =>
                   asset.Name.Equals($"AkilliBayatAdminSetup-{versionText}.exe", StringComparison.OrdinalIgnoreCase))
               ?? exeAssets.FirstOrDefault(asset =>
                   asset.Name.Equals($"AkilliBayatAdmin-Guncelleme-{versionText}.exe", StringComparison.OrdinalIgnoreCase))
               ?? exeAssets.FirstOrDefault(asset =>
                   asset.Name.Equals("AkilliBayatAdminSetup.exe", StringComparison.OrdinalIgnoreCase))
               ?? exeAssets.FirstOrDefault(asset =>
                   asset.Name.Contains("AkilliBayat", StringComparison.OrdinalIgnoreCase));
    }

    private static string ExtractVersion(string tagName)
    {
        var match = VersionPattern().Match(tagName ?? "");
        return match.Success ? match.Groups["version"].Value : "";
    }

    private static string NormalizeDigest(string digest)
    {
        if (string.IsNullOrWhiteSpace(digest)) return "";
        const string prefix = "sha256:";
        return digest.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? digest[prefix.Length..]
            : digest;
    }

    [GeneratedRegex(@"(?<version>\d+\.\d+\.\d+(?:\.\d+)?)", RegexOptions.CultureInvariant)]
    private static partial Regex VersionPattern();

    private sealed class GitHubRelease
    {
        [System.Text.Json.Serialization.JsonPropertyName("tag_name")]
        public string TagName { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("body")]
        public string Body { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("html_url")]
        public string HtmlUrl { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("draft")]
        public bool Draft { get; set; }

        [System.Text.Json.Serialization.JsonPropertyName("prerelease")]
        public bool Prerelease { get; set; }

        [System.Text.Json.Serialization.JsonPropertyName("assets")]
        public List<GitHubAsset> Assets { get; set; } = [];
    }

    private sealed class GitHubAsset
    {
        [System.Text.Json.Serialization.JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("browser_download_url")]
        public string DownloadUrl { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("size")]
        public long Size { get; set; }

        [System.Text.Json.Serialization.JsonPropertyName("digest")]
        public string Digest { get; set; } = "";

        [System.Text.Json.Serialization.JsonPropertyName("state")]
        public string State { get; set; } = "";
    }
}
