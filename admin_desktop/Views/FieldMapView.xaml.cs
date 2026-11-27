using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using Microsoft.Web.WebView2.Core;
namespace AkilliBayatAdmin.Views;
public partial class FieldMapView : UserControl
{
    private bool _ready, _initializing;
    private int _refreshGeneration;
    public FieldMapView() { InitializeComponent(); IsVisibleChanged += async (_, _) => { if (IsVisible) await InitializeAsync(); else { _refreshGeneration++; if (_ready) Browser.CoreWebView2.PostWebMessageAsJson("{\"type\":\"clear\"}"); } }; }
    private async void Retry_Click(object sender, RoutedEventArgs e) { if (_ready) await RefreshAsync(); else await InitializeAsync(); }
    private async Task InitializeAsync()
    {
        if (_ready) { await RefreshAsync(); return; } if (_initializing) return; _initializing = true;
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), ClientSecurityPolicy.IsDemo ? "AkilliBayatDemo" : "AkilliBayatAdmin", "FieldMap");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile, options: new CoreWebView2EnvironmentOptions { Language = "tr-TR" });
            await Browser.EnsureCoreWebView2Async(environment);
            Browser.CoreWebView2.Settings.AreDevToolsEnabled = false; Browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            Browser.CoreWebView2.Settings.UserAgent += " AkilliBayatAdmin/" + typeof(FieldMapView).Assembly.GetName().Version?.ToString(3);
            Browser.CoreWebView2.SetVirtualHostNameToFolderMapping("bayat-map.local", Path.Combine(AppContext.BaseDirectory, "Assets", "Map"), CoreWebView2HostResourceAccessKind.DenyCors);
            Browser.CoreWebView2.NavigationStarting += (_, args) => { if (!args.Uri.StartsWith("https://bayat-map.local/", StringComparison.Ordinal)) args.Cancel = true; };
            Browser.CoreWebView2.NewWindowRequested += (_, args) => { args.Handled = true; if (args.Uri == "https://www.openstreetmap.org/copyright") System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(args.Uri) { UseShellExecute = true }); };
            Browser.CoreWebView2.WebMessageReceived += async (_, args) =>
            {
                if (args.Source != "https://bayat-map.local/index.html" || !IsVisible || DataContext is not MainViewModel vm) return;
                try
                {
                    using var json = JsonDocument.Parse(args.WebMessageAsJson); var data = json.RootElement;
                    switch (data.GetProperty("action").GetString())
                    {
                        case "ready": _ready = true; Fallback.Visibility = Visibility.Collapsed; await RefreshAsync(); break;
                        case "refresh": await RefreshAsync(); break;
                        case "open-request": await vm.OpenMapRequestAsync(data.GetProperty("id").GetString()!); break;
                        case "save-region":
                            if (MessageBox.Show("Çizilen alanı çalışma bölgesi olarak kaydetmek istiyor musunuz? Bu alan resmî mahalle sınırı olarak tanımlanmaz.", "Alan kaydı", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes) return;
                            await vm.SaveMapRegionAsync(data.GetProperty("name").GetString()!, data.GetProperty("coordinates").Deserialize<double[][]>()!); await RefreshAsync(); break;
                        case "archive-region":
                            if (MessageBox.Show("Seçilen çalışma alanı arşivlensin mi?", "Alan arşivleme", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
                            await vm.ArchiveMapRegionAsync(data.GetProperty("id").GetString()!); await RefreshAsync(); break;
                    }
                }
                catch (Exception error) { Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "error", message = error.Message })); }
            };
            Browser.CoreWebView2.Navigate("https://bayat-map.local/index.html");
        }
        catch (Exception) { Fallback.Visibility = Visibility.Visible; Status.Text = "Harita başlatılamadı. WebView2 kurulumunu ve yerel harita dosyalarını kontrol edin. Google Maps için Adres Haritası sekmesini açabilirsiniz."; }
        finally { _initializing = false; }
    }
    private async Task RefreshAsync()
    {
        if (!_ready || !IsVisible || DataContext is not MainViewModel vm || !vm.IsLoggedIn) return;
        var generation = ++_refreshGeneration;
        try { var payload = await vm.GetFieldMapAsync(); if (generation != _refreshGeneration || !IsVisible || !vm.IsLoggedIn) return; Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "data", payload, demo = ClientSecurityPolicy.IsDemo, canManage = vm.HasPermission("neighborhoods.update") })); Fallback.Visibility = Visibility.Collapsed; }
        catch (Exception error) { if (generation == _refreshGeneration && IsVisible && vm.IsLoggedIn) Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "error", message = error.Message })); }
    }
}
