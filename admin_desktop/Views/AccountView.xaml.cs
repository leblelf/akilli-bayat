using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.ViewModels;
namespace AkilliBayatAdmin.Views;
public partial class AccountView : UserControl
{
    public AccountView() => InitializeComponent();
    private async void EnrollMfa_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel vm) await vm.BeginMfaEnrollmentAsync(CurrentPassword.Password);
        CurrentPassword.Clear();
    }
    private async void DisableMfa_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel vm) await vm.DisableMfaWithPasswordAsync(CurrentPassword.Password);
        CurrentPassword.Clear();
    }
    private async void ChangePassword_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        vm.CurrentPassword = CurrentPassword.Password;
        vm.NewProfilePassword = NewPassword.Password;
        vm.ConfirmProfilePassword = ConfirmPassword.Password;
        await vm.ChangePasswordCommand.ExecuteAsync(null);
        if (string.IsNullOrEmpty(vm.CurrentPassword)) { CurrentPassword.Clear(); NewPassword.Clear(); ConfirmPassword.Clear(); }
    }
}
