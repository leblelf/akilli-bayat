using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;

internal static partial class Program
{
    private static void VerifyWorkspaceNavigation()
    {
        using var vm = new MainViewModel(); vm.InitializeUi();
        var userField = typeof(MainViewModel).GetField("_user", BindingFlags.NonPublic | BindingFlags.Instance)!;
        var notify = typeof(MainViewModel).GetMethod("NotifyRoleProperties", BindingFlags.NonPublic | BindingFlags.Instance)!;
        var resolve = typeof(MainViewModel).GetMethod("ResolveWorkspaceRoute", BindingFlags.NonPublic | BindingFlags.Instance)!;
        void User(string role, params string[] permissions) { userField.SetValue(vm, new AdminUser { Role = role, Permissions = permissions.ToList() }); notify.Invoke(vm, null); }
        void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
        User("superAdmin", "*");
        var leaves = ModuleWorkspaces.All.SelectMany(group => group.Tabs.Select(tab => tab.Key)).ToArray();
        Check(leaves.Distinct().Count() == leaves.Length, "A leaf route is present in multiple workspaces.");
        Check(vm.NavigationItems.All(item => !leaves.Contains(item.Key)), "Duplicate leaf remains in sidebar.");
        foreach (var group in ModuleWorkspaces.All)
        {
            Check(vm.NavigationItems.Count(item => item.Key == group.Key) == 1, "Missing / duplicate workspace: " + group.Key);
            Check((string?)resolve.Invoke(vm, [group.Key]) == group.Tabs[0].Key, "Default route differs: " + group.Key);
            foreach (var tab in group.Tabs)
            {
                vm.CurrentPageKey = tab.Key;
                Check(vm.WorkspaceTitle == group.Label && vm.HasWorkspace, "Deep link lost group: " + tab.Key);
                Check(vm.WorkspaceTabs.Count(item => item.IsActive) == 1 && vm.WorkspaceTabs.Single(item => item.IsActive).Key == tab.Key, "Tab selection lost: " + tab.Key);
                Check(vm.NavigationItems.Single(item => item.IsActive).Key == group.Key, "Sidebar highlight lost: " + tab.Key);
                Check((string?)resolve.Invoke(vm, [tab.Key]) == tab.Key, "Legacy deep link was redirected: " + tab.Key);
            }
        }
        Check(vm.QuickAccessItems.Count() == 6, "Dashboard shortcuts lost modules.");
        vm.GlobalSearchText = "veteriner";
        Check(vm.SearchPageShortcuts.Single().Key == "op-veterinary", "Search must open the matching inner tab.");
        vm.GlobalSearchText = "tarım";
        Check(vm.SearchPageShortcuts.Count() == 1, "Search duplicated the agriculture service.");
        User("receptionist", "operations.read");
        Check((string?)resolve.Invoke(vm, ["workspace-requests"]) == "op-application", "Reception must open its permitted application route.");
        Check(resolve.Invoke(vm, ["workspace-documents"]) is null, "Reception must not gain document access.");
        vm.CurrentPageKey = "op-application";
        Check(vm.WorkspaceTabs.Count == 1 && vm.WorkspaceTabs[0].Key == "op-application", "Reception sees an unauthorized tab.");
        User("mukhtar", "requests.read", "content.read");
        vm.CurrentPageKey = "animals";
        Check((string?)resolve.Invoke(vm, ["workspace-animals"]) == "animals" && vm.WorkspaceTabs.Count == 1, "Content-only role lost public content or gained operations.");
        vm.GlobalSearchText = "veteriner"; Check(!vm.SearchPageShortcuts.Any(), "Shortcut leaked an unauthorized submodule.");
        User("staff", "operations.read");
        vm.CurrentPageKey = "op-animal";
        Check(vm.WorkspaceTabs.Count == 2 && vm.WorkspaceTabs.All(tab => tab.Key.StartsWith("op-")), "Operational role gained public publishing tab.");
        var user = (AdminUser)userField.GetValue(vm)!; user.MustChangePassword = true; notify.Invoke(vm, null);
        Check(!vm.NavigationGroups.Any() && !vm.WorkspaceTabs.Any(), "Security remediation bypass through grouped routes.");
        userField.SetValue(vm, null); notify.Invoke(vm, null);
        Check(!vm.HasWorkspace && !vm.WorkspaceTabs.Any() && !vm.NavigationGroups.Any(), "Logged-out account retains module access.");
        Console.WriteLine("PASS 8 consolidated workspaces, 17 legacy routes, permission-filtered tabs, reception/content/operations roles, search shortcuts, logout and remediation guards.");
    }

    private static void VerifyWorkspaceShell(HwndSource source, string output, bool light)
    {
        using var vm = new MainViewModel(); vm.InitializeUi();
        typeof(MainViewModel).GetField("_user", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(vm,
            new AdminUser { FirstName = "Arayüz", LastName = "Testi", Role = "superAdmin", Permissions = ["*"] });
        vm.IsLoggedIn = true; vm.CurrentPageKey = "op-veterinary"; vm.CurrentViewKind = "operations"; vm.CurrentPageTitle = "Veteriner İşlemleri";
        vm.Breadcrumb = "Belediye Hizmetleri / Hayvan Hizmetleri / Veteriner İşlemleri";
        var shell = new AdminShell { DataContext = vm, FontSize = 13, FontFamily = (FontFamily)Application.Current.Resources["AppFont"] };
        shell.SetResourceReference(Control.BackgroundProperty, "AppBackground");
        var root = new AdornerDecorator { Child = shell }; source.RootVisual = root;
        foreach (var size in new[] { new Size(1180, 720), new(1366, 768), new(1440, 900), new(1920, 1080) })
        {
            root.Width = size.Width; root.Height = size.Height; root.Measure(size); root.Arrange(new Rect(size)); root.UpdateLayout(); Pump();
            var bar = Descendants(shell).OfType<WorkspaceBar>().Single();
            var buttons = Descendants(bar).OfType<Button>().Where(button => button.IsVisible).ToArray();
            if (buttons.Length != 3 || buttons.Any(button => button.Command != vm.NavigateUiCommand)) throw new Exception("Workspace tab command / visibility binding lost.");
            foreach (var button in buttons)
            {
                var bounds = button.TransformToAncestor(root).TransformBounds(new Rect(button.RenderSize));
                if (bounds.Right > size.Width + 1 || bounds.Bottom > size.Height + 1) throw new Exception("Workspace tab clipped at " + size);
            }
            var selected = buttons.Single(button => Equals(button.CommandParameter, "op-veterinary"));
            if (selected.Foreground != Application.Current.Resources["Accent"]) throw new Exception("Selected workspace tab is not theme aware.");
            var view = Descendants(shell).OfType<OperationsView>().Single();
            if (view.TransformToAncestor(root).Transform(new Point()).Y < bar.TransformToAncestor(root).Transform(new Point(0, bar.ActualHeight)).Y - 1) throw new Exception("Workspace tabs overlap module content.");
            var table = Descendants(view).OfType<DataGrid>().Single();
            if (table.ActualHeight < 100) throw new Exception("Workspace table is too short at " + size);
            var bitmap = new RenderTargetBitmap((int)size.Width, (int)size.Height, 96, 96, PixelFormats.Pbgra32); bitmap.Render(root);
            var encoder = new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(bitmap));
            using var stream = File.Create(Path.Combine(output, $"workspace-shell-{(light ? "light" : "dark")}-{size.Width:0}x{size.Height:0}.png")); encoder.Save(stream);
        }
        source.RootVisual = null;
        Console.WriteLine($"PASS {(light ? "light" : "dark")} consolidated service shell: 3 accessible tabs, active state, no content overlap at 4 desktop sizes.");
    }
}
