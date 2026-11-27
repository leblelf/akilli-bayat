using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using Microsoft.Web.WebView2.Core;

namespace AkilliBayatAdmin.Views;

public partial class MapView : UserControl
{
    private bool _initializing;
    private bool _ready;
    private Uri _currentUri = BayatMapLocation.CenterUri();

    public MapView()
    {
        InitializeComponent();
        IsVisibleChanged += async (_, _) =>
        {
            if (!IsVisible) return;
            await InitializeMapAsync();
            if (DataContext is MainViewModel vm)
                await vm.LoadMapLocationsCommand.ExecuteAsync(null);
        };
    }

    private async Task InitializeMapAsync()
    {
        if (_ready || _initializing) return;
        _initializing = true;
        MapStatus.Text = "Google Maps hazırlanıyor…";
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AkilliBayatAdmin", "MapBrowser");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile,
                options: new CoreWebView2EnvironmentOptions { Language = "tr-TR" });
            await MapBrowser.EnsureCoreWebView2Async(environment);
            MapBrowser.CoreWebView2.NavigationStarting += (_, _) => MapStatus.Text = "Harita yükleniyor…";
            MapBrowser.CoreWebView2.NavigationCompleted += (_, args) =>
            {
                if (args.IsSuccess)
                {
                    MapStatus.Text = "Google Maps • Bayat merkezi: " + BayatMapLocation.Coordinates;
                    MapFallback.Visibility = Visibility.Collapsed;
                    MapBrowser.Visibility = Visibility.Visible;
                }
                else if (args.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                    ShowError("Harita yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.");
            };
            MapBrowser.CoreWebView2.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps)
                    OpenExternal(uri);
            };
            _ready = true;
            MapBrowser.Visibility = Visibility.Visible;
            MapFallback.Visibility = Visibility.Collapsed;
            MapBrowser.CoreWebView2.Navigate(_currentUri.AbsoluteUri);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            ShowError("Uygulama içi harita için Microsoft Edge WebView2 gerekiyor. Google Maps'te Aç düğmesini kullanabilirsiniz.");
        }
        catch (Exception)
        {
            ShowError("Harita başlatılamadı. Tekrar deneyebilir veya Google Maps'te Aç düğmesini kullanabilirsiniz.");
        }
        finally { _initializing = false; }
    }

    private void ShowError(string message)
    {
        MapStatus.Text = message; FallbackMessage.Text = message;
        MapBrowser.Visibility = Visibility.Collapsed; MapFallback.Visibility = Visibility.Visible;
    }

    private async Task NavigateAsync(Uri uri)
    {
        _currentUri = uri;
        if (!_ready) await InitializeMapAsync();
        else
        {
            MapBrowser.Visibility = Visibility.Visible; MapFallback.Visibility = Visibility.Collapsed;
            MapBrowser.CoreWebView2.Navigate(uri.AbsoluteUri);
        }
    }

    private async void Center_Click(object sender, RoutedEventArgs e) =>
        await NavigateAsync(BayatMapLocation.CenterUri(SatelliteOption.IsChecked == true));
    private void OpenMaps_Click(object sender, RoutedEventArgs e) => OpenExternal(_currentUri);
    private void Directions_Click(object sender, RoutedEventArgs e) => OpenExternal(BayatMapLocation.DirectionsUri);
    private async void Retry_Click(object sender, RoutedEventArgs e) => await NavigateAsync(_currentUri);
    private async void Basemap_Changed(object sender, RoutedEventArgs e)
    {
        if (IsLoaded) await NavigateAsync(BayatMapLocation.CenterUri(SatelliteOption.IsChecked == true));
    }
    private void Neighborhood_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        StreetSelector.ItemsSource = (NeighborhoodSelector.SelectedItem as NeighborhoodDto)?.Streets.Where(street => street.IsActive);
        StreetSelector.SelectedIndex = -1;
    }
    private async void ShowLocation_Click(object sender, RoutedEventArgs e)
    {
        if (NeighborhoodSelector.SelectedItem is not NeighborhoodDto neighborhood)
        { await NavigateAsync(BayatMapLocation.CenterUri(SatelliteOption.IsChecked == true)); return; }
        await NavigateAsync(BayatMapLocation.SearchUri(neighborhood.Name, (StreetSelector.SelectedItem as StreetDto)?.Name));
    }
    private void OpenExternal(Uri uri)
    {
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch { MapStatus.Text = "Varsayılan tarayıcı açılamadı."; }
    }
}
