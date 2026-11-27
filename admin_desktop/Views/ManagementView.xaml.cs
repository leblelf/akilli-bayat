using System.Windows.Controls;
using System.Windows;
using AkilliBayatAdmin.ViewModels;
namespace AkilliBayatAdmin.Views;
public partial class ManagementView : UserControl
{
    public ManagementView()
    {
        InitializeComponent();
        DataContextChanged += (_, e) =>
        {
            if (e.NewValue is MainViewModel vm) vm.PropertyChanged += (_, args) =>
            { if (args.PropertyName == nameof(vm.NewPassword) && vm.NewPassword.Length == 0) PersonnelPassword.Clear(); };
        };
    }
    private void PersonnelPassword_Changed(object sender, RoutedEventArgs e)
    { if (DataContext is MainViewModel vm) vm.NewPassword = PersonnelPassword.Password; }
}
