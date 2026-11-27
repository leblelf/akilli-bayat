using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace AkilliBayatDemoLauncher;

public static class LauncherHost
{
    public static ProcessStartInfo CreateStartInfo(string node, string root)
    {
        var start = new ProcessStartInfo(node)
        {
            WorkingDirectory = root,
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        start.ArgumentList.Add(Path.Combine(root, "demo", "run-demo.mjs"));
        start.ArgumentList.Add("--desktop");
        return start;
    }

    public static string FindNode(string root)
    {
        var bundled = Path.Combine(root, "runtime", "node", "node.exe");
        if (File.Exists(bundled) && (File.GetAttributes(bundled) & FileAttributes.ReparsePoint) == 0)
            return bundled;

        var folders = new[] {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "nodejs")
        }.Concat((Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator));
        foreach (var folder in folders)
        {
            var clean = folder.Trim().Trim('"');
            if (!Path.IsPathFullyQualified(clean)) continue;
            var candidate = Path.Combine(clean, "node.exe");
            if (File.Exists(candidate)) return candidate;
        }
        throw new FileNotFoundException("Node.js bulunamadı. Uygulama bileşenleri eksik; kurulumu onarın.");
    }
}

internal static class Program
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int MessageBoxW(IntPtr owner, string text, string caption, uint type);
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr handle);
    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr handle);
    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr handle, int command);

    [STAThread]
    private static int Main()
    {
        using var singleton = new Mutex(false, "Local\\AkilliBayatDemoLauncher");
        var acquired = false;
        try
        {
            try { acquired = singleton.WaitOne(0); }
            catch (AbandonedMutexException) { acquired = true; }
            if (!acquired)
            {
                if (ActivateExisting()) return 0;
                // A previous launcher can be releasing its mutex while it closes.
                // Do not silently discard a legitimate new launch when no window exists.
                acquired = singleton.WaitOne(2000);
                if (!acquired) throw new InvalidOperationException("Başlatıcı başka bir işlem tarafından kullanılıyor. Birkaç saniye sonra yeniden deneyin.");
            }
            if (ActivateExisting()) return 0;
            var root = AppContext.BaseDirectory;
            if (!File.Exists(Path.Combine(root, "demo", "run-demo.mjs")))
                throw new FileNotFoundException("Başlatıcı demo dosyalarının yanında bulunmalıdır. Uygulamayı onarın veya yeniden kurun.");
            var start = LauncherHost.CreateStartInfo(LauncherHost.FindNode(root), root);
            var logFolder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AkilliBayatDemo", "logs");
            Directory.CreateDirectory(logFolder);
            var logFile = Path.Combine(logFolder, "launcher.log");
            if ((File.GetAttributes(logFolder) & FileAttributes.ReparsePoint) != 0 ||
                (File.Exists(logFile) && (File.GetAttributes(logFile) & FileAttributes.ReparsePoint) != 0))
                throw new IOException("Başlatıcı günlük dizini bir bağlantı olamaz.");
            using var log = new StreamWriter(new FileStream(logFile, FileMode.Create, FileAccess.Write, FileShare.Read), new UTF8Encoding(false)) { AutoFlush = true };
            var logLock = new object();
            long written = 0;
            void Record(string? line)
            {
                if (line is null) return;
                lock (logLock)
                {
                    if (written >= 2 * 1024 * 1024) return;
                    // Bound each run's diagnostic file; never log environment variables or secrets.
                    var safeLine = line.Length > 8192 ? line[..8192] : line;
                    log.WriteLine(safeLine);
                    written += Encoding.UTF8.GetByteCount(safeLine) + 2;
                }
            }
            using var host = new Process { StartInfo = start };
            host.OutputDataReceived += (_, args) => Record(args.Data);
            host.ErrorDataReceived += (_, args) => Record(args.Data);
            host.Start();
            host.BeginOutputReadLine();
            host.BeginErrorReadLine();
            host.WaitForExit();
            if (host.ExitCode != 0)
            {
                MessageBoxW(IntPtr.Zero,
                    "Akıllı Bayat başlatılamadı. Başka bir demo penceresi açıksa onu kullanın. Uygulama bileşenlerini onarın.\n\nAyrıntılı günlük:\n" + logFile,
                    "Akıllı Bayat — Başlatma sorunu", 0x10);
            }
            return host.ExitCode;
        }
        catch (Exception error)
        {
            MessageBoxW(IntPtr.Zero, "Akıllı Bayat açılamadı.\n\n" + error.Message, "Akıllı Bayat — Başlatma sorunu", 0x10);
            return 1;
        }
        finally { if (acquired) singleton.ReleaseMutex(); }
    }

    private static bool ActivateExisting()
    {
        var expected = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "desktop", "AkilliBayatAdmin.exe"));
        foreach (var process in Process.GetProcessesByName("AkilliBayatAdmin"))
        {
            using (process)
            {
                try
                {
                    if (!string.Equals(process.MainModule?.FileName, expected, StringComparison.OrdinalIgnoreCase) || process.MainWindowHandle == IntPtr.Zero) continue;
                    if (IsIconic(process.MainWindowHandle)) ShowWindow(process.MainWindowHandle, 9);
                    SetForegroundWindow(process.MainWindowHandle);
                    return true;
                }
                catch (System.ComponentModel.Win32Exception) { }
                catch (InvalidOperationException) { }
            }
        }
        return false;
    }
}
