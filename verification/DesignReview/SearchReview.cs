using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Data;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;

internal static partial class Program
{
    private static void VerifySearchShell(HwndSource source, string output, bool light)
    {
        using var vm = new MainViewModel();
        vm.InitializeUi(); // No account or network calls during initialization.
        typeof(MainViewModel).GetField("_user", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(vm,
            new AdminUser { FirstName = "Arayüz", LastName = "Testi", Role = "superAdmin", Permissions = ["*"] });
        vm.IsLoggedIn = true; vm.CurrentPageKey = vm.CurrentViewKind = "search"; vm.CurrentPageTitle = "Genel Arama";
        vm.GlobalSearchText = "yol"; vm.AppliedSearchLabel = "Aranan: yol"; vm.GlobalSearchPageLabel = "2 kayıt · Sayfa 1 / 1";
        vm.GlobalSearchMessage = "Çevrimdışı arama görünümü testi. Bu örnekler veritabanına yazılmaz.";
        vm.GlobalSearchResults.Add(new() { Id = "test1", Number = "BYT-2026-A7K92M", Kind = "request", Title = "Cumhuriyet Caddesi yol onarım talebi", CitizenName = "Görsel Test", Status = "inProgress", Priority = "critical", Neighborhood = "Merkez", DepartmentName = "Fen İşleri Müdürlüğü", CreatedAt = DateTime.Now });
        vm.GlobalSearchResults.Add(new() { Id = "test2", Number = "EVR-2026-000048", Kind = "incoming", Title = "Yol bakım programı hakkında kurum yazısı", Status = "pending", Priority = "normal", Neighborhood = "Cumhuriyet", DepartmentName = "Yazı İşleri Müdürlüğü", CreatedAt = DateTime.Now });
        vm.GlobalSearchBusy = true; vm.GlobalSearchBusy = false; // Update empty-state notification.
        var shell = new AdminShell { DataContext = vm, FontSize = 13, FontFamily = (FontFamily)Application.Current.Resources["AppFont"] };
        shell.SetResourceReference(Control.BackgroundProperty, "AppBackground");
        var root = new AdornerDecorator { Child = shell }; source.RootVisual = root;
        foreach (var size in new[] { new Size(1180, 720), new(1366, 768), new(1440, 900), new(1920, 1080) })
        {
            root.Width = size.Width; root.Height = size.Height; root.Measure(size); root.Arrange(new Rect(size)); root.UpdateLayout(); Pump();
            var boxes = Descendants(shell).OfType<TextBox>().Where(x => x.IsVisible && BindingOperations.GetBinding(x, TextBox.TextProperty)?.Path.Path == "GlobalSearchText").ToArray();
            if (boxes.Length != 2 || boxes.Any(box => BindingOperations.GetBinding(box, TextBox.TextProperty)!.UpdateSourceTrigger != UpdateSourceTrigger.PropertyChanged
                || !box.InputBindings.OfType<KeyBinding>().Any(key => key.Key == Key.Enter && key.Command == vm.RunGlobalSearchCommand))) throw new Exception("Top bar / search page Enter or immediate text binding is missing.");
            var table = Descendants(shell).OfType<DataGrid>().Single(x => x.IsVisible);
            if (table.ActualHeight < 100) throw new Exception($"Search table is too short at {size}: {table.ActualHeight}");
            var buttons = Descendants(shell).OfType<Button>().Where(button => button.IsVisible && (button.Command == vm.RunGlobalSearchCommand || button.Command == vm.OpenSearchResultCommand)).ToArray();
            if (buttons.Length < 4) throw new Exception("Search / open result buttons did not bind.");
            foreach (var button in buttons)
            {
                var bounds = button.TransformToAncestor(root).TransformBounds(new Rect(button.RenderSize));
                if (bounds.Right > size.Width + 1 || bounds.Bottom > size.Height + 1) throw new Exception("Search action is clipped: " + button.Content);
            }
            var image = new RenderTargetBitmap((int)size.Width, (int)size.Height, 96, 96, PixelFormats.Pbgra32); image.Render(root);
            var encoder = new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(image));
            using var stream = File.Create(Path.Combine(output, $"search-shell-{(light ? "light" : "dark")}-{size.Width:0}x{size.Height:0}.png")); encoder.Save(stream);
        }
        source.RootVisual = null;
        Console.WriteLine($"PASS {(light ? "light" : "dark")} global search: top/page Enter binding, live query text, populated results and reachable actions at 4 desktop sizes.");
    }
}
