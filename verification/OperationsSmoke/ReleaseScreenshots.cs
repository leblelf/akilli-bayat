using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using AkilliBayatAdmin.Converters;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;

// Actual WPF controls and live API-loaded view model from the owned disposable
// acceptance database. Never reads the presenter's data or session files.
internal static class ReleaseScreenshots
{
    public static async Task Capture(MainViewModel vm, string name)
    {
        var output = Environment.GetEnvironmentVariable("BAYAT_RELEASE_SCREENSHOTS");
        if (string.IsNullOrEmpty(output)) return;
        Directory.CreateDirectory(output);
        var resources = Application.Current.Resources;
        if (!resources.Contains("SidebarWidth"))
        {
            resources.MergedDictionaries.Add(new ResourceDictionary { Source = new Uri("/AkilliBayatAdmin;component/Themes/DesignSystem.xaml", UriKind.Relative) });
            resources["BoolVisibility"] = new AkilliBayatAdmin.Converters.BooleanToVisibilityConverter();
            resources["InverseBoolVisibility"] = new InverseBooleanToVisibilityConverter();
            resources["PageVisibility"] = new StringEqualsToVisibilityConverter();
            resources["SidebarWidth"] = new SidebarWidthConverter();
            resources["StringNotEmptyVisibility"] = new StringNotEmptyToVisibilityConverter();
        }
        using var source = new HwndSource(new HwndSourceParameters("Akilli Bayat isolated acceptance render") { WindowStyle = unchecked((int)0x80000000), Width = 1440, Height = 900 });
        foreach (var light in new[] { true, false })
        {
            typeof(ThemeService).GetMethod("Apply", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, [light, false]);
            var shell = new AdminShell { DataContext = vm, Width = 1440, Height = 900 };
            // The production Window paints this background outside AdminShell.
            var host = new Border { Background = (Brush)resources["AppBackground"], Child = shell, Width = 1440, Height = 900 };
            source.RootVisual = host;
            host.Measure(new Size(1440, 900)); host.Arrange(new Rect(0, 0, 1440, 900)); host.UpdateLayout();
            await Application.Current.Dispatcher.InvokeAsync(() => {}, DispatcherPriority.ApplicationIdle);
            await Task.Delay(300);
            shell.UpdateLayout();
            var bitmap = new RenderTargetBitmap(1440, 900, 96, 96, PixelFormats.Pbgra32); bitmap.Render(host);
            var encoder = new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(bitmap));
            using var stream = File.Create(Path.Combine(output, name + (light ? "-light.png" : "-dark.png"))); encoder.Save(stream);
            source.RootVisual = null;
        }
        Console.WriteLine("PASS real WPF/live isolated API screenshot: " + name + " light/dark; demo data only.");
    }
}
