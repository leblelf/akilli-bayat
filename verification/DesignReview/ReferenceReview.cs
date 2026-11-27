using System.Collections.ObjectModel;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using AkilliBayatAdmin.Controls;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;

internal static partial class Program
{
    private static void VerifyReferenceShell(HwndSource source, string output, bool light)
    {
        using var vm = new MainViewModel();
        typeof(MainViewModel).GetField("_user", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(vm,
            new AdminUser { FirstName = "Arayüz", LastName = "Testi", Role = "superAdmin", Permissions = ["*"] });
        vm.InitializeUi(); vm.IsLoggedIn = true;
        vm.DashboardUpdatedLabel = "Çevrimdışı görsel test";
        vm.Breadcrumb = "Görsel test / Genel Bakış";
        vm.AverageResolution = "18,4 saat"; vm.CriticalRequestCount = 3;
        var labels = new[] { "Toplam Talep", "Bekleyen Talepler", "İşlemde", "Tamamlanan", "Reddedilen / İptal", "Aktif Personel" };
        var icons = new[] { "\uE8BD", "\uE823", "\uE9D5", "\uE930", "\uE814", "\uE77B" };
        var values = new[] { "248", "42", "36", "162", "8", "24" };
        for (var i = 0; i < labels.Length; i++) vm.UiKpis.Add(new(labels[i], values[i], "Yalnız çevrimdışı test verisi", icons[i]));
        foreach (var row in new[] { new MetricCard("Yol", 88), new("Su", 64), new("Temizlik", 48), new("Park", 30), new("Diğer", 18) }) vm.CategoryRows.Add(row);
        for (var i = 0; i < 30; i++) vm.DashboardTrendRows.Add(new CountRow { Key = new DateTime(2026, 10, 8).AddDays(i).ToString("yyyy-MM-dd"), Count = 3 + i % 7 + (i % 5) * 2 });
        for (var i = 1; i <= 8; i++) vm.UiRequests.Add(new($"TEST-{i:0000}", $"Görsel test {i}", "Arayüz denetimi", "Yol", "Test mahallesi", "Test birimi", "", "Normal", i % 2 == 0 ? "Tamamlandı" : "İşlemde", "06.11.2026"));
        vm.DashboardNeighborhoodRows.Add(new CountRow { Key = "Test mahallesi", Count = 12 });
        vm.UiActivities.Add(new("10:20", "Çevrimdışı yerleşim kontrolü", "Bu kayıtlar yalnız test belleğindedir; API ve veritabanı kullanılmaz."));
        var shell = new AdminShell { DataContext = vm, FontSize = 13, FontFamily = (FontFamily)Application.Current.Resources["AppFont"] };
        shell.SetResourceReference(Control.BackgroundProperty, "AppBackground");
        var host = new Grid(); host.Children.Add(shell);
        var watermark = new Border { Padding = new Thickness(10, 4, 10, 4), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Bottom };
        watermark.SetResourceReference(Border.BackgroundProperty, "Surface");
        var text = new TextBlock { Text = "ÇEVRİMDIŞI GÖRSEL TEST · Örnekler veritabanına kaydedilmez", FontSize = 10 };
        text.SetResourceReference(TextBlock.ForegroundProperty, "TextSecondary"); watermark.Child = text; host.Children.Add(watermark);
        var root = new AdornerDecorator { Child = host }; source.RootVisual = root;
        foreach (var size in new[] { new Size(1180, 720), new(1366, 768), new(1440, 900), new(1600, 900), new(1920, 1080) })
        foreach (var collapsed in new[] { false, true })
        {
            vm.IsSidebarCollapsed = collapsed;
            root.Width = size.Width; root.Height = size.Height;
            root.Measure(size); root.Arrange(new Rect(size)); root.UpdateLayout(); Pump();
            var sidebar = (Border)shell.FindName("Sidebar");
            if (Math.Abs(sidebar.ActualWidth - (collapsed ? 78 : 236)) > 1) throw new Exception("Sidebar collapse binding failed.");
            var logo = Descendants(sidebar).OfType<Image>().Single();
            if (logo.Source is not BitmapSource bitmap || bitmap.PixelWidth < 1) throw new Exception("Sidebar logo resource failed.");
            var buttons = Descendants(shell).OfType<Button>().Where(button => button.IsVisible).ToArray();
            var activeButton = buttons.First(button => button.Command == vm.NavigateUiCommand && Equals(button.CommandParameter, "dashboard"));
            if (activeButton.Foreground != Application.Current.Resources["SidebarAccent"])
                throw new Exception("Active sidebar item does not use its contrasting accent.");
            if (buttons.Count(button => button.Command == vm.NavigateUiCommand) < 25) throw new Exception("Shell navigation bindings were lost.");
            foreach (var button in buttons.Where(button => button.Command == vm.NavigateUiCommand || button.Command == vm.ToggleSidebarCommand))
            {
                var bounds = button.TransformToAncestor(root).TransformBounds(new Rect(button.RenderSize));
                if (bounds.Right > size.Width + 1 || bounds.Left < -1) throw new Exception("Shell button exceeds window width: " + button.CommandParameter);
            }
            var filename = $"reference-shell-{(light ? "light" : "dark")}-{size.Width:0}x{size.Height:0}{(collapsed ? "-collapsed" : "")}.png";
            var image = new RenderTargetBitmap((int)size.Width, (int)size.Height, 96, 96, PixelFormats.Pbgra32); image.Render(root);
            var encoder = new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(image));
            using var stream = File.Create(System.IO.Path.Combine(output, filename)); encoder.Save(stream);
        }
        VerifyChartUpdates();
        source.RootVisual = null;
        Console.WriteLine($"PASS {(light ? "light" : "dark")} full shell: 5 desktop sizes, expanded/collapsed navigation, logo and command bindings; reactive chart data.");
    }

    private static void VerifyChartUpdates()
    {
        var categories = new ObservableCollection<MetricCard>();
        var donut = new CategoryDonutChart { ItemsSource = categories };
        categories.Add(new("Tek kategori", 10));
        var path = Descendants(donut).OfType<System.Windows.Shapes.Path>().Single();
        if (path.Data is not CombinedGeometry ring || ring.FillContains(new Point(80, 80))) throw new Exception("Single-category donut must have a hole.");
        categories.Add(new("İkinci kategori", 4));
        if (Descendants(donut).OfType<System.Windows.Shapes.Path>().Count() != 2) throw new Exception("Donut did not update after collection add.");
        categories.Clear();
        if (Descendants(donut).OfType<System.Windows.Shapes.Path>().Any()) throw new Exception("Donut retained cleared data.");
        var trendRows = new ObservableCollection<CountRow>();
        var trend = new RequestTrendChart { ItemsSource = trendRows };
        trendRows.Add(new() { Key = "2026-11-01", Count = 0 });
        if (!Descendants(trend).OfType<Ellipse>().Any()) throw new Exception("Single trend value is invisible.");
        trendRows.Add(new() { Key = "2026-11-05", Count = 8 });
        var line = Descendants(trend).OfType<Polyline>().Single();
        if (line.Points[0].Y != 200 || line.Points[1].Y != 0) throw new Exception("Trend axis does not reflect count scale.");
        trendRows.Clear();
        if (Descendants(trend).OfType<Polyline>().Any()) throw new Exception("Trend retained cleared data.");
    }
}
