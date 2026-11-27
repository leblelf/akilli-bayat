using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using AkilliBayatAdmin;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Controls;
using AkilliBayatAdmin.Converters;

// Offline XAML layout checks. No login, saved-token access, API writes or DB fixtures.
internal static partial class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            // A unique, non-routable endpoint gives this process its own empty
            // token-store scope. Never load the installed application's session.
            Environment.SetEnvironmentVariable("AKILLI_BAYAT_API_URL", $"https://ui-{Guid.NewGuid():N}.invalid/api/v1/");
            VerifyConnectionSettings();
            VerifyWorkspaceNavigation();
            // Load only shared resources, never App.xaml's production StartupUri.
            var app = new Application();
            app.Resources.MergedDictionaries.Add(new ResourceDictionary { Source=new Uri("/AkilliBayatAdmin;component/Themes/DesignSystem.xaml",UriKind.Relative) });
            app.Resources["BoolVisibility"]=new AkilliBayatAdmin.Converters.BooleanToVisibilityConverter();
            app.Resources["InverseBoolVisibility"]=new InverseBooleanToVisibilityConverter();
            app.Resources["PageVisibility"]=new StringEqualsToVisibilityConverter();
            app.Resources["SidebarWidth"]=new SidebarWidthConverter();
            app.Resources["StringNotEmptyVisibility"]=new StringNotEmptyToVisibilityConverter();
            // Attach the controls to an undisplayed native presentation source so
            // Loaded/IsVisible and adorners behave as they do in the real shell.
            // WS_VISIBLE is deliberately absent: this does not open a test window.
            using var source = new HwndSource(new HwndSourceParameters("AkilliBayat offline design review") { WindowStyle = unchecked((int)0x80000000), Width = 1920, Height = 1080 });
            var output=Path.GetFullPath(args.FirstOrDefault()??"verification/design-review");Directory.CreateDirectory(output);
            VerifySurveyResults(source, output);
            VerifyCitizenPlatform(source,output);
            if(args.Contains("--platform-only")){app.Shutdown();return 0;}
            if(args.Contains("--surveys-only")){app.Shutdown();return 0;}
            VerifyThemeNotices(source, output);
            if (args.Contains("--notifications-only")) { app.Shutdown(); return 0; }
            using var vm=new MainViewModel();
            vm.InitializeUi();
            typeof(MainViewModel).GetField("_user",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(vm,
                new AdminUser { FirstName="Arayüz",LastName="Testi",Role="superAdmin",Permissions=["*"] });
            vm.IsLoggedIn=true;
            vm.InboxItems.Add(new InboxItemDto { Id="000000000000000000000001", Title="Onayınız bekleniyor", Message="Çevrimdışı görsel test bildirimi. Kayda git ve okundu işaretle düğmelerini kontrol edin.", LinkedPage="operations/000000000000000000000001", ScheduledAt=DateTime.UtcNow, IsCritical=true });
            vm.InboxItems.Add(new InboxItemDto { Id="000000000000000000000002", Title="Birim duyurusu", Message="Yalnız görsel test verisi; gerçek gönderim yapılmadı.", ScheduledAt=DateTime.UtcNow, IsRead=true });
            vm.UnreadInboxCount=1;
            vm.Departments.Add(new DepartmentDto { Id="test-a", Name="Fen İşleri Müdürlüğü", IsActive=true });
            vm.Departments.Add(new DepartmentDto { Id="test-b", Name="Park ve Bahçeler Müdürlüğü", IsActive=true });
            vm.SelectedAdminUser=new AdminUser { FirstName="Görsel", LastName="Test", Role="vicePresident", ManagedDepartments=["test-a"], IsActive=true };
            foreach(var label in new[]{"Toplam Talep","Bekleyen Talepler","İşlemde","Tamamlanan","Reddedilen / İptal","Aktif Personel"})
                vm.UiKpis.Add(new(label,"—","Görsel test · veri bekleniyor","\uE8BD"));
            var cases=new (string Key,string Kind,Func<UserControl> Build)[] {
                ("dashboard","dashboard",()=>new DashboardView()),("search","search",()=>new SearchView()),("requests","requests",()=>new RequestsView()),
                ("tasks","tasks",()=>new TasksView()),("op-incoming","operations",()=>new OperationsView()),("inbox","inbox",()=>new InboxView()),("personnel","management",()=>new ManagementView()),
                ("citizens","management",()=>new ManagementView()),("departments","management",()=>new ManagementView()),
                ("neighborhoods","management",()=>new ManagementView()),("announcements","content",()=>new ContentView()),
                ("news","content",()=>new ContentView()),("events","content",()=>new ContentView()),
                ("notifications","notifications",()=>new CommunicationView()),("emergency","emergency",()=>new CommunicationView()),
                ("animals","services",()=>new ServiceView()),("agriculture","services",()=>new ServiceView()),
                ("tourism","services",()=>new ServiceView()),("pharmacies","services",()=>new ServiceView()),("surveys","services",()=>new ServiceView()),
                ("reports","reports",()=>new SystemView()),("audit","audit",()=>new SystemView()),("settings","settings",()=>new SystemView()),
                ("files","files",()=>new SystemView()),("profile","profile",()=>new AccountView()),("help","help",()=>new AccountView()),
                ("municipality","municipality",()=>new OfficialWebsiteView()),
                ("request-detail","requests",()=>new RequestsView()),("content-editor","content",()=>new ContentView())
            };
            var tested=0;
            foreach(var light in new[]{true,false})
            {
                typeof(ThemeService).GetMethod("Apply",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{light,false});
                VerifyContrast(app);
                VerifyReferenceShell(source, output, light);
                VerifySearchShell(source, output, light);
                VerifyWorkspaceShell(source, output, light);
                if (args.Contains("--reference-only")) continue;
                VerifyScrollBars(source, output, light);
                var badge = new StatusBadge { Text = "Tamamlandı" };
                if (((TextBlock)badge.Child).Foreground != app.Resources["Success"]) throw new Exception("Status badge theme is stale.");
                badge.Text = "İşlemde";
                if (((TextBlock)badge.Child).Foreground != app.Resources["Warning"]) throw new Exception("Turkish status mapping is incorrect.");
                foreach(var width in new[]{920,1100,1340,1660})
                foreach(var item in cases)
                {
                    vm.CurrentPageKey=item.Key;vm.CurrentViewKind=item.Kind;vm.CurrentPageTitle=vm.NavigationItems.FirstOrDefault(n=>n.Key==item.Key)?.Label??(item.Key=="profile"?"Profilim":item.Key=="help"?"Yardım":item.Key);vm.CurrentPageSubtitle="Görsel doğrulama · boş kayıt durumu";
                    vm.IsRequestDetailOpen = item.Key == "request-detail";
                    vm.IsContentEditorOpen = item.Key == "content-editor";
                    if(vm.IsRequestDetailOpen) vm.SelectedRequest = new MunicipalityRequestDto { Title="Görsel test — uzun başlıklı talep ayrıntısı", TrackingNumber="YALNIZ-ARAYUZ-TESTI", Description="Bu metin yalnız çevrimdışı çizim kontrolünde kullanılır. Veritabanına yazılmaz.", Status="inProgress", Urgency="high", Neighborhood="Test alanı", Address="Yalnız düzen doğrulaması", CreatedAt=DateTime.Today, UpdatedAt=DateTime.Today };
                    if(vm.IsContentEditorOpen) vm.SelectedContent = new ContentItemDto { Title="Çevrimdışı editör testi", Body="Bu alan veritabanına gönderilmez.", Type="announcement" };
                    var view=item.Build();view.DataContext=vm;view.Width=width;view.Height=740;view.FontFamily=new FontFamily("Segoe UI Variable Text, Segoe UI");view.FontSize=13;
                    view.SetResourceReference(Control.BackgroundProperty,"AppBackground");
                    var root=new AdornerDecorator { Child=view,Width=width,Height=740 };source.RootVisual=root;
                    root.Measure(new Size(width,740));root.Arrange(new Rect(0,0,width,740));root.UpdateLayout();
                    root.Dispatcher.Invoke(()=>{},DispatcherPriority.Loaded);
                    if(!view.IsVisible)throw new Exception("Review view is not attached to a presentation source.");
                    if(((SolidColorBrush)view.Foreground).Color!=((SolidColorBrush)app.Resources["TextPrimary"]).Color)throw new Exception(item.Key+" does not inherit the theme foreground.");
                    foreach(var control in Descendants(root).OfType<ItemsControl>().Where(control=>!control.IsVisible))
                        if(AdornerLayer.GetAdornerLayer(control)?.GetAdorners(control)?.Any(hint=>hint.Visibility==Visibility.Visible)==true)
                            throw new Exception(item.Key+" has an empty-state overlay leaking from a hidden table.");
                    var bitmap=new RenderTargetBitmap(width,740,96,96,PixelFormats.Pbgra32);bitmap.Render(root);
                    if(width==1100){var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bitmap));using var stream=File.Create(Path.Combine(output,$"{item.Key}-{(light?"light":"dark")}.png"));encoder.Save(stream);}
                    tested++;
                }
            }
            Console.WriteLine($"PASS {tested} offline page/theme/width layouts; {tested / 4} page PNGs + 20 shell PNGs; semantic text contrast >= 4.5:1. Live maps and authentication require separate UI checks.");
            app.Shutdown();return 0;
        }
        catch(Exception error){Console.Error.WriteLine(error);return 1;}
    }
    static void VerifyContrast(Application app)
    {
        static double L(Color c){static double V(byte n){var s=n/255d;return s<=.04045?s/12.92:Math.Pow((s+.055)/1.055,2.4);}return .2126*V(c.R)+.7152*V(c.G)+.0722*V(c.B);}
        foreach(var pair in new[]{("TextPrimary","Surface"),("TextSecondary","Surface"),("MutedText","InputBackground"),("ButtonText","Accent"),("DangerButtonText","Danger"),("Success","SuccessSoft"),("Warning","WarningSoft"),("Danger","DangerSoft"),("Purple","PurpleSoft"),("SidebarText","SidebarBackground"),("SidebarMuted","SidebarBackground"),("SidebarAccent","SidebarActive"),("SidebarDanger","SidebarBackground"),("Accent","Surface"),("AccentSecond","Surface")})
        {
            var a=L(((SolidColorBrush)app.Resources[pair.Item1]).Color);var b=L(((SolidColorBrush)app.Resources[pair.Item2]).Color);
            var contrast=(Math.Max(a,b)+.05)/(Math.Min(a,b)+.05);
            if(contrast<4.5)throw new Exception($"Low contrast {pair}: {contrast:F2}");
        }
    }
    static IEnumerable<DependencyObject> Descendants(DependencyObject parent)
    {
        for(var i=0;i<VisualTreeHelper.GetChildrenCount(parent);i++)
        {
            var child=VisualTreeHelper.GetChild(parent,i);yield return child;
            foreach(var descendant in Descendants(child))yield return descendant;
        }
    }
}
