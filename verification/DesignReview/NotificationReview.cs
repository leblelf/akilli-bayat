using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;

internal static partial class Program
{
    private static void VerifyThemeNotices(HwndSource source, string output)
    {
        foreach (var light in new[] { true, false })
        {
            // Never persist theme preferences or touch a real login session in this test.
            typeof(ThemeService).GetMethod("Apply", BindingFlags.NonPublic | BindingFlags.Static)!
                .Invoke(null, new object[] { light, false });
            VerifyContrast(Application.Current);
            using var vm = new MainViewModel();
            vm.InitializeUi();
            vm.ErrorMessage = "Test: gerçek hata korunmalı.";
            var shell = new AdminShell { DataContext = vm, Width = 1366, Height = 768, FontSize = 13 };
            source.RootVisual = shell;
            shell.Measure(new Size(1366, 768)); shell.Arrange(new Rect(0, 0, 1366, 768)); shell.UpdateLayout(); Pump();
            var banner = (Border)shell.FindName("ThemeNoticeBanner");
            RequireNotice(banner.Visibility == Visibility.Collapsed, "Notice was visible before a theme change.");
            var previousToast = vm.ToastMessage;
            var previousToastVisible = vm.IsToastVisible;

            var message = light ? "Açık tema etkinleştirildi." : "Koyu tema etkinleştirildi.";
            vm.ThemeNotice.Show(message); Pump(); shell.UpdateLayout();
            RequireNotice(banner.Visibility == Visibility.Visible, "The top notice did not appear.");
            RequireNotice(Descendants(banner).OfType<TextBlock>().Any(text => text.Text == message), "Notice text binding failed.");
            RequireNotice(vm.ToastMessage == previousToast && vm.IsToastVisible == previousToastVisible, "Theme notification changed the independent toast.");
            var bitmap = new RenderTargetBitmap(1366, 768, 96, 96, PixelFormats.Pbgra32); bitmap.Render(shell);
            var png = new PngBitmapEncoder(); png.Frames.Add(BitmapFrame.Create(bitmap));
            using (var stream = File.Create(Path.Combine(output, $"theme-notice-{(light ? "light" : "dark")}.png"))) png.Save(stream);
            WaitForNotice(1000);
            RequireNotice(banner.Visibility == Visibility.Visible, "Notice disappeared too early.");
            WaitForNotice(1250); Pump();
            RequireNotice(banner.Visibility == Visibility.Collapsed && banner.ActualHeight == 0, "Notice did not collapse after two seconds.");
            RequireNotice(vm.ErrorMessage == "Test: gerçek hata korunmalı.", "Theme notice cleared an unrelated error.");

            vm.ThemeNotice.Show("İlk tema"); WaitForNotice(1200);
            vm.ThemeNotice.Show("Son tema"); WaitForNotice(1000);
            RequireNotice(vm.ThemeNotice.Message == "Son tema", "An old timeout hid the newest notice.");
            WaitForNotice(1250);
            RequireNotice(vm.ThemeNotice.Message == "", "Replacement notice did not expire.");

            vm.ThemeNotice.Show("Aynı tema"); WaitForNotice(1200);
            vm.ThemeNotice.Show("Aynı tema"); WaitForNotice(1000);
            RequireNotice(vm.ThemeNotice.Message == "Aynı tema", "Repeated text did not restart the timer.");
            vm.ThemeNotice.Clear(); Pump();
            RequireNotice(banner.Visibility == Visibility.Collapsed, "Explicit clearing failed.");
            vm.ThemeNotice.Show("Kapanan pencere"); vm.Dispose();
            vm.ThemeNotice.Show("Görünmemeli");
            RequireNotice(vm.ThemeNotice.Message == "", "A disposed view model restarted its notice.");
            source.RootVisual = null;
            Console.WriteLine($"PASS {(light ? "light" : "dark")} theme notice: 2s expiry, banner collapse, rapid/repeated changes, independent errors, no duplicate toast, disposal.");
        }
    }

    private static void RequireNotice(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private static void WaitForNotice(int milliseconds)
    {
        var frame = new DispatcherFrame();
        var timer = new DispatcherTimer(DispatcherPriority.Background) { Interval = TimeSpan.FromMilliseconds(milliseconds) };
        timer.Tick += (_, _) => { timer.Stop(); frame.Continue = false; };
        timer.Start(); Dispatcher.PushFrame(frame);
    }
}
