using System.Windows.Controls;
using System.Windows.Input;
using AkilliBayatAdmin.ViewModels;
namespace AkilliBayatAdmin.Views;
public partial class SearchView : UserControl
{
    public SearchView() => InitializeComponent();
    private void OpenResult(object sender, MouseButtonEventArgs e)
    {
        if (e.OriginalSource is System.Windows.DependencyObject source && ItemsControl.ContainerFromElement((DataGrid)sender, source) is DataGridRow row
            && DataContext is MainViewModel vm && vm.OpenSearchResultCommand.CanExecute(row.Item))
        { vm.OpenSearchResultCommand.Execute(row.Item); e.Handled = true; }
    }
}
