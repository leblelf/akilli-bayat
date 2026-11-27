using System.Windows;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Services;

namespace AkilliBayatAdmin;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        ThemeService.ApplySavedTheme();
        InitializeComponent();
        var viewModel = new MainViewModel();
        viewModel.InitializeUi();
        DataContext = viewModel;
        Loaded += MainWindow_Loaded;
        Closed += (_, _) => (DataContext as MainViewModel)?.Dispose();
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel viewModel) return;
        try
        {
            ClientSecurityPolicy.ValidateApiAddress(ClientSecurityPolicy.ConfiguredApiAddress);
            var backendReady = await BackendLauncher.EnsureStartedAsync();
            if (!backendReady) { viewModel.ErrorMessage = "Yerel geliştirme servisi başlatılamadı. Sunucu bağlantı ayarlarını kontrol edin."; return; }
            await viewModel.InitializeAsync();
        }
        catch (InvalidOperationException) { viewModel.ErrorMessage = "Sunucu bağlantısı henüz yapılandırılmadı. Aşağıdaki Sunucu bağlantı ayarları düğmesini kullanın. Sunucu kurulana kadar giriş yapılamaz."; }
        catch (Exception error) when (error is System.IO.IOException or UnauthorizedAccessException)
        { viewModel.ErrorMessage = "Bağlantı ayarları okunamadı. Bilgi işlem birimine başvurun; mevcut oturum dosyaları korunmuştur."; }
    }

    private async void ConnectionSettings_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel oldModel || oldModel.IsLoggedIn || oldModel.LoginButtonText != "Giriş Yap") return;
        if (new Views.ConnectionSetupWindow { Owner = this }.ShowDialog() != true) return;
        var model = new MainViewModel(); model.InitializeUi();
        DataContext = model; oldModel.Dispose(); PasswordInput.Clear(); VisiblePasswordInput.Clear();
        await model.InitializeAsync();
    }

    private async void Login_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel viewModel)
        {
            await viewModel.LoginAsync(PasswordInput.Password);
            if (viewModel.IsLoggedIn || viewModel.IsMfaChallengePending) { PasswordInput.Clear(); VisiblePasswordInput.Clear(); }
        }
    }

    private void ForgotPassword_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel vm) new Views.PasswordResetWindow(vm) { Owner = this }.ShowDialog();
    }

    private bool _isPasswordVisible;

    private void TogglePasswordVisibility_Click(object sender, RoutedEventArgs e)
    {
        _isPasswordVisible = !_isPasswordVisible;
        PasswordInput.Visibility = _isPasswordVisible ? Visibility.Collapsed : Visibility.Visible;
        VisiblePasswordInput.Visibility = _isPasswordVisible ? Visibility.Visible : Visibility.Collapsed;
        if (_isPasswordVisible) { VisiblePasswordInput.Text = PasswordInput.Password; VisiblePasswordInput.Focus(); VisiblePasswordInput.CaretIndex = VisiblePasswordInput.Text.Length; }
        else { PasswordInput.Password = VisiblePasswordInput.Text; PasswordInput.Focus(); }
    }

    private void PasswordInput_PasswordChanged(object sender, RoutedEventArgs e)
    { if (!_isPasswordVisible && VisiblePasswordInput.Text != PasswordInput.Password) VisiblePasswordInput.Text = PasswordInput.Password; }

    private void VisiblePasswordInput_TextChanged(object sender, System.Windows.Controls.TextChangedEventArgs e)
    { if (_isPasswordVisible && PasswordInput.Password != VisiblePasswordInput.Text) PasswordInput.Password = VisiblePasswordInput.Text; }
}
