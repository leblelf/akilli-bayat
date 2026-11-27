using System.Windows.Controls;
using System.Windows;
namespace AkilliBayatAdmin.Views;
public partial class SurveyResultsView : UserControl
{
    public SurveyResultsView()
    {
        InitializeComponent();
        IsVisibleChanged += (_, _) => { if (IsVisible) Dispatcher.BeginInvoke(() => BringIntoView(new Rect(0,0,10,80))); };
    }
}
