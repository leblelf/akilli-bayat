using AkilliBayatDemoLauncher;
using System.Diagnostics;

static void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}
var root = @"C:\Sunum dosyaları\Akıllı Bayat";
var start = LauncherHost.CreateStartInfo(@"C:\Program Files\nodejs\node.exe", root);
Check(!start.UseShellExecute, "A shell must never be used.");
Check(start.CreateNoWindow, "The Node process must not allocate a console.");
Check(start.WindowStyle == ProcessWindowStyle.Hidden, "Child windows must be hidden.");
Check(start.RedirectStandardOutput && start.RedirectStandardError, "Output must go to the diagnostic log, not a console.");
Check(start.ArgumentList.Count == 2 && start.ArgumentList[0] == Path.Combine(root, "demo", "run-demo.mjs") && start.ArgumentList[1] == "--desktop", "Spaces and Turkish characters must be passed without shell quoting.");
Check(start.WorkingDirectory == root, "Runtime must stay in the selected demo install.");
Check(!start.Environment.ContainsKey("AKILLI_BAYAT_API_URL") || start.Environment["AKILLI_BAYAT_API_URL"] == Environment.GetEnvironmentVariable("AKILLI_BAYAT_API_URL"), "Launcher must not rewrite production connection settings.");
Check(File.Exists(LauncherHost.FindNode()), "Installed Node.js must be discoverable.");
Console.WriteLine("PASS launcher: no shell, no console, hidden child, captured output, safe arguments, correct working directory, untouched settings and Node discovery.");
