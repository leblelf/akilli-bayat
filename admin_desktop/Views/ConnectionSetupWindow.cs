using System.Net.Http;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.Services;

namespace AkilliBayatAdmin.Views;

public sealed class ConnectionSetupWindow : Window
{
    public ConnectionSetupWindow()
    {
        Title = "Sunucu bağlantısı"; Width = 560; SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize; WindowStartupLocation = WindowStartupLocation.CenterOwner;
        SetResourceReference(BackgroundProperty, "Surface"); SetResourceReference(ForegroundProperty, "TextPrimary");
        FontFamily = (System.Windows.Media.FontFamily)Application.Current.Resources["AppFont"]; FontSize = 13;
        var panel = new StackPanel { Margin = new Thickness(28) };
        panel.Children.Add(new TextBlock { Text = "Sunucu bağlantısı", Style = (Style)FindResource("PageTitle") });
        panel.Children.Add(new TextBlock { Text = "Bu uygulama belediyenin merkezi sunucusuna bağlanır. Sunucu henüz kurulmadıysa giriş yapılamaz. Yalnız bilgi işlem biriminizin verdiği güvenilir HTTPS adresini kullanın.", Margin = new Thickness(0, 12, 0, 20), TextWrapping = TextWrapping.Wrap });
        panel.Children.Add(new TextBlock { Text = "HTTPS API adresi", Margin = new Thickness(0, 0, 0, 6) });
        var address = new TextBox { Text = ClientSecurityPolicy.ConfiguredApiAddress ?? "", ToolTip = "https://kurum-sunucusu/api/v1/", IsReadOnly = ConnectionSettings.IsEnvironmentManaged };
        panel.Children.Add(address);
        var message = new TextBlock { Text = ConnectionSettings.IsEnvironmentManaged ? "Adres kurumun ortam ayarlarından yönetiliyor; bu ekrandan değiştirilemez." : "Sunucu adresini kaydetmek hesap oluşturmaz. İlk yönetici hesabını sunucu sorumlusu tanımlar.", TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 12, 0, 20) };
        message.SetResourceReference(TextBlock.ForegroundProperty, "TextSecondary"); panel.Children.Add(message);
        var buttons = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Right };
        var test = new Button { Content = "Bağlantıyı test et", Style = (Style)FindResource("SecondaryButton"), Margin = new Thickness(0, 0, 8, 0) };
        var cancel = new Button { Content = "Vazgeç", Style = (Style)FindResource("SecondaryButton"), Margin = new Thickness(0, 0, 8, 0), IsCancel = true };
        var save = new Button { Content = "Kaydet", Style = (Style)FindResource("PrimaryButton"), IsEnabled = !ConnectionSettings.IsEnvironmentManaged };
        buttons.Children.Add(test); buttons.Children.Add(cancel); buttons.Children.Add(save); panel.Children.Add(buttons);
        var lifetime = new CancellationTokenSource(); var cancellationToken = lifetime.Token;
        Closed += (_, _) => { lifetime.Cancel(); lifetime.Dispose(); };
        test.Click += async (_, _) =>
        {
            test.IsEnabled = save.IsEnabled = false;
            try
            {
                var uri = ConnectionSettings.NormalizeServer(address.Text);
                message.Text = "Bağlantı kontrol ediliyor…";
                using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(8), MaxResponseContentBufferSize = 65536 };
                using var response = await client.GetAsync(new Uri(uri, "health"), cancellationToken);
                response.EnsureSuccessStatusCode();
                using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
                if (!json.RootElement.TryGetProperty("success", out var success) || success.ValueKind != JsonValueKind.True ||
                    !json.RootElement.TryGetProperty("data", out var data) || !data.TryGetProperty("status", out var status) || status.GetString() != "ok")
                    throw new InvalidOperationException("Sunucu yanıtı Akıllı Bayat sağlık kontrolüyle eşleşmiyor.");
                message.Text = "Sunucuya ulaşıldı. Adresi kaydedip kurum hesabınızla giriş yapabilirsiniz.";
            }
            catch (InvalidOperationException error) { message.Text = error.Message; }
            catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
            { message.Text = "Sunucuya doğrulanmış bağlantı kurulamadı. Adres, internet bağlantısı ve sunucu sertifikasını bilgi işlem birimine kontrol ettirin."; }
            finally { test.IsEnabled = true; save.IsEnabled = !ConnectionSettings.IsEnvironmentManaged; }
        };
        save.Click += (_, _) =>
        {
            try { ConnectionSettings.Save(address.Text); DialogResult = true; }
            catch (Exception error) when (error is InvalidOperationException or System.IO.IOException or UnauthorizedAccessException or JsonException) { message.Text = error.Message; }
        };
        Content = panel;
    }
}
