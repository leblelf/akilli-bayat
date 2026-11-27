using System.Diagnostics;
using System.IO;
using System.Net.Sockets;

namespace AkilliBayatAdmin.Services;

public static class BackendLauncher
{
    private const int ApiPort = 4000;
    private const int MongoPort = 27017;
    private static Process? _backendProcess;
    private static Process? _mongoProcess;

    public static async Task<bool> EnsureStartedAsync()
    {
        // Üretim masaüstü yalnızca merkezi API istemcisidir. Yerel API ve Mongo
        // geliştirme amacıyla açıkça etkinleştirilmedikçe başlatılmaz.
        if (!ClientSecurityPolicy.LocalDevelopmentEnabled) return true;
        var endpoint = ClientSecurityPolicy.ValidateApiAddress(
            ClientSecurityPolicy.ConfiguredApiAddress);
        if (!endpoint.IsLoopback || endpoint.Port != ApiPort) return true;
        if (await IsListeningAsync()) return true;

        var backendDirectory = FindBackendDirectory();
        var nodeExecutable = FindNodeExecutable();
        if (backendDirectory is null || nodeExecutable is null) return false;

        if (!await IsPortListeningAsync(MongoPort) && !await StartMongoAsync())
            return false;

        // İlk yönetici kurulumu ayrı ve operatör tarafından yürütülen bir adımdır.

        try
        {
            var startInfo = new ProcessStartInfo
            {
                FileName = nodeExecutable,
                WorkingDirectory = backendDirectory,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
            };
            startInfo.ArgumentList.Add("src/server.js");
            _backendProcess = Process.Start(startInfo);

            for (var attempt = 0; attempt < 24; attempt++)
            {
                await Task.Delay(500);
                if (await IsListeningAsync()) return true;
                if (_backendProcess?.HasExited == true) return false;
            }
        }
        catch
        {
            return false;
        }

        return false;
    }

    private static string? FindBackendDirectory()
    {
        var configured = ClientSecurityPolicy.Setting("AKILLI_BAYAT_BACKEND_DIR");
        var candidates = new[]
        {
            configured,
            Path.Combine(AppContext.BaseDirectory, "backend"),
            Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "backend")),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
                "New project", "akilli_bayat_mobil", "backend"),
        };

        return candidates.FirstOrDefault(path =>
            !string.IsNullOrWhiteSpace(path) &&
            File.Exists(Path.Combine(path, "src", "server.js")) &&
            File.Exists(Path.Combine(path, ".env")));
    }

    private static string? FindNodeExecutable()
    {
        var candidates = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                "nodejs", "node.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs", "nodejs", "node.exe"),
        };
        var direct = candidates.FirstOrDefault(File.Exists);
        if (direct is not null) return direct;

        var pathValue = Environment.GetEnvironmentVariable("PATH") ?? "";
        return pathValue.Split(Path.PathSeparator)
            .Select(directory => Path.Combine(directory.Trim(), "node.exe"))
            .FirstOrDefault(File.Exists);
    }

    private static async Task<bool> IsListeningAsync()
        => await IsPortListeningAsync(ApiPort);

    private static async Task<bool> IsPortListeningAsync(int port)
    {
        try
        {
            using var client = new TcpClient();
            await client.ConnectAsync("127.0.0.1", port)
                .WaitAsync(TimeSpan.FromMilliseconds(500));
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static async Task<bool> StartMongoAsync()
    {
        var mongodExecutable = FindMongoExecutable();
        if (mongodExecutable is null) return false;

        var localRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "AkilliBayatAdmin");
        var dataDirectory = Path.Combine(localRoot, "mongodb-data");
        Directory.CreateDirectory(dataDirectory);

        try
        {
            var startInfo = new ProcessStartInfo
            {
                FileName = mongodExecutable,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
            };
            startInfo.ArgumentList.Add("--dbpath");
            startInfo.ArgumentList.Add(dataDirectory);
            startInfo.ArgumentList.Add("--port");
            startInfo.ArgumentList.Add(MongoPort.ToString());
            startInfo.ArgumentList.Add("--bind_ip");
            startInfo.ArgumentList.Add("127.0.0.1");
            startInfo.ArgumentList.Add("--logpath");
            startInfo.ArgumentList.Add(Path.Combine(localRoot, "mongodb.log"));
            startInfo.ArgumentList.Add("--logappend");
            _mongoProcess = Process.Start(startInfo);

            for (var attempt = 0; attempt < 30; attempt++)
            {
                await Task.Delay(500);
                if (await IsPortListeningAsync(MongoPort)) return true;
                if (_mongoProcess?.HasExited == true) return false;
            }
        }
        catch
        {
            return false;
        }

        return false;
    }

    private static string? FindMongoExecutable()
    {
        var serverRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            "MongoDB", "Server");
        if (Directory.Exists(serverRoot))
        {
            var installed = Directory.GetDirectories(serverRoot)
                .OrderByDescending(path => path)
                .Select(path => Path.Combine(path, "bin", "mongod.exe"))
                .FirstOrDefault(File.Exists);
            if (installed is not null) return installed;
        }

        return null;
    }

    private static async Task RunAdminSeedAsync(string nodeExecutable, string backendDirectory)
    {
        try
        {
            var startInfo = new ProcessStartInfo
            {
                FileName = nodeExecutable,
                WorkingDirectory = backendDirectory,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
            };
            startInfo.ArgumentList.Add("src/scripts/seed-super-admin.js");
            using var process = Process.Start(startInfo);
            if (process is not null)
                await process.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(30));
        }
        catch
        {
            // API yine başlatılır; varsa mevcut yönetici hesabı kullanılabilir.
        }
    }
}
