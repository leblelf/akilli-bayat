using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;
using AkilliBayatAdmin.Services;
internal static partial class Program
{
    private static void VerifyCitizenPlatform(HwndSource source,string output)
    {
        using var vm=new MainViewModel();vm.InitializeUi();
        // The shell exists before session restoration. Bind first, then authenticate
        // so the test catches stale permission visibility after remembered login.
        var earlyView=new CitizenPlatformView{DataContext=vm,Width=1100,Height=768};
        source.RootVisual=earlyView;earlyView.Measure(new Size(1100,768));earlyView.Arrange(new Rect(0,0,1100,768));earlyView.UpdateLayout();Pump();
        var privacy=Descendants(earlyView).OfType<Button>().Single(b=>Equals(b.Content,"Kişisel Veri Talepleri"));
        var deliveries=Descendants(earlyView).OfType<Button>().Single(b=>Equals(b.Content,"İleti Teslim Kuyruğu"));
        var slotForm=Descendants(earlyView).OfType<Button>().Single(b=>b.Command==vm.CreatePlatformSlotCommand);
        if(privacy.Visibility!=Visibility.Collapsed || deliveries.Visibility!=Visibility.Collapsed || slotForm.IsEnabled)throw new Exception("Unauthenticated platform controls exposed.");
        typeof(MainViewModel).GetField("_user",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(vm,new AdminUser{FirstName="Görsel",LastName="Test",Role="superAdmin",Permissions=["*"]});
        var notify=typeof(MainViewModel).GetMethod("NotifyRoleProperties",BindingFlags.NonPublic|BindingFlags.Instance)!;
        notify.Invoke(vm,null);Pump();
        if(privacy.Visibility!=Visibility.Visible || deliveries.Visibility!=Visibility.Visible || !slotForm.IsEnabled)throw new Exception("Restored session did not refresh platform permissions.");
        typeof(MainViewModel).GetField("_user",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(vm,new AdminUser{Role="staff",Permissions=["requests.read"]});
        notify.Invoke(vm,null);Pump();
        if(privacy.Visibility!=Visibility.Collapsed || deliveries.Visibility!=Visibility.Collapsed || slotForm.IsEnabled)throw new Exception("Platform controls retained another role's access.");
        typeof(MainViewModel).GetField("_user",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(vm,new AdminUser{Role="superAdmin",Permissions=["*"]});
        notify.Invoke(vm,null);Pump();
        Console.WriteLine("PASS restored-session platform tabs and editing state refresh; staff controls stay restricted.");
        vm.CurrentPageKey="citizen-platform";vm.CurrentViewKind="citizen-platform";
        vm.PlatformRows.Add(new CitizenPlatformRow{Title="Vatandaş görüşmesi",Person="Kurgusal Vatandaş",Date="20.11.2026 10:00",Status="Kontenjan: 5 · Açık",Detail="Kurgusal Vatandaş · Kaydedildi"});
        vm.PlatformDepartments.Add(new DepartmentDto{Id="test",Name="Fen İşleri Müdürlüğü"});vm.PlatformDepartment=vm.PlatformDepartments[0];
        foreach(var light in new[]{true,false})foreach(var size in new[]{new Size(1100,768),new Size(1360,900)})
        {
            typeof(ThemeService).GetMethod("Apply",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{light,false});
            var root=new CitizenPlatformView{DataContext=vm,Width=size.Width,Height=size.Height};root.SetResourceReference(Control.BackgroundProperty,"AppBackground");source.RootVisual=root;root.Measure(size);root.Arrange(new Rect(size));root.UpdateLayout();Pump();
            if(!Descendants(root).OfType<Button>().Any(b=>b.Command==vm.CreatePlatformSlotCommand))throw new Exception("Platform save command is not bound.");
            if(Descendants(root).OfType<DataGrid>().Single().Items.Count!=1)throw new Exception("Platform table not bound.");
            var bitmap=new RenderTargetBitmap((int)size.Width,(int)size.Height,96,96,PixelFormats.Pbgra32);bitmap.Render(root);var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bitmap));using var stream=File.Create(Path.Combine(output,$"platform-{(light?"light":"dark")}-{size.Width}.png"));encoder.Save(stream);
        }
        var shell=new AdminShell{DataContext=vm};if(!LogicalDescendants(shell).OfType<CitizenPlatformView>().Any())throw new Exception("Citizen platform route missing from shell.");
        source.RootVisual=null;Console.WriteLine("PASS citizen platform light/dark responsive layout, table, save command and shell route.");
    }
    private static IEnumerable<DependencyObject> LogicalDescendants(DependencyObject item){foreach(var child in LogicalTreeHelper.GetChildren(item))if(child is DependencyObject d){yield return d;foreach(var nested in LogicalDescendants(d))yield return nested;}}
}
