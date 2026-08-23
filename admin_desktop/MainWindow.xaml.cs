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
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel viewModel) return;
        var backendReady = await BackendLauncher.EnsureStartedAsync();
        if (!backendReady)
            viewModel.ErrorMessage = "Giriş servisi başlatılamadı. Node.js ve MongoDB hizmetini kontrol edin.";
        await viewModel.InitializeAsync();
    }

    private async void Login_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel viewModel)
            await viewModel.LoginAsync(PasswordInput.Password);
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
