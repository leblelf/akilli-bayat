using System.Reflection;
using System.Windows;
using System.Windows.Threading;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;

internal static class Program
{
    [STAThread]
    private static int Main()
    {
        var app = new Application();
        var result = 1;
        app.Startup += async (_, _) =>
        {
            try { await VerifyAsync(); result = 0; }
            catch (Exception error) { Console.Error.WriteLine(error); }
            finally { app.Shutdown(); }
        };
        app.Run();
        return result;
    }

    private static async Task VerifyAsync()
    {
        var originalCulture = System.Globalization.CultureInfo.CurrentCulture;
        System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.GetCultureInfo("tr-TR");
        Require(BayatMapLocation.Coordinates == "40.642577, 34.258556", "Map coordinates changed with Turkish number formatting.");
        Require(BayatMapLocation.CenterUri().AbsoluteUri.Contains("40.642577%2C34.258556"), "Map center URL is invalid.");
        Require(BayatMapLocation.CenterUri(true).Query.Contains("basemap=satellite"), "Satellite map URL is invalid.");
        System.Globalization.CultureInfo.CurrentCulture = originalCulture;
        Console.WriteLine("PASS desktop: map coordinates and Google Maps URLs");
        var token = Environment.GetEnvironmentVariable("BAYAT_TEST_TOKEN") ?? throw new Exception("Isolated test token required.");
        var api = new ApiClient();
        Authenticate(api, token);
        var municipality = await api.MunicipalityInfoAsync();
        Require(municipality.Phone == "03643813008" && municipality.Resources.Count == 1, "Official municipality details could not be read.");
        var officialNews = (await api.ContentAsync("news")).Single();
        Require(officialNews.HasSource && officialNews.Source!.Url == "https://www.corumbayat.bel.tr/haber/test",
            "Source link was lost in desktop JSON mapping.");
        Console.WriteLine("PASS desktop: official municipality info, news source links");
        var vm = new MainViewModel { CurrentPageKey = "personnel", CurrentViewKind = "management" };
        var vmApi = (ApiClient)typeof(MainViewModel).GetField("_api", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(vm)!;
        Authenticate(vmApi, token);
        typeof(MainViewModel).GetField("_user", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(vm,
            new AdminUser { FirstName = "Test", LastName = "Yönetici", Role = "superAdmin" });
        vm.IsLoggedIn = true;
        vm.NewPersonCommand.Execute(null);
        var department = await api.CreateDepartmentAsync("Test Müdürlüğü", "TEST");
        vm.SelectedDepartment = department;
        vm.NewFirstName = "Deneme"; vm.NewLastName = "Personel";
        vm.NewEmail = "personel@example.com"; vm.NewPassword = "GeciciParola123!";
        await vm.CreateAdminUserCommand.ExecuteAsync(null);
        var staff = (await api.AdminUsersAsync()).Single(user => user.Email == "personel@example.com");
        Require(staff.Department?.Id == department.Id, "Staff must have an active department.");
        vm.SelectedAdminUser = vm.AdminUsers.Single(user => user.Id == staff.Id);
        Require(vm.NewFirstName == "Deneme", "Personnel form did not load the selected record.");
        vm.SelectedDepartment = department;
        vm.NewFirstName = "Düzenlendi"; vm.PersonIsActive = false;
        await vm.SaveAdminUserCommand.ExecuteAsync(null);
        staff = (await api.AdminUsersAsync()).Single(user => user.Id == staff.Id);
        Require(staff.FirstName == "Düzenlendi" && !staff.IsActive && staff.Department?.Id == department.Id,
            "Personnel edit did not persist or response could not be deserialized.");
        Console.WriteLine("PASS desktop: personnel create, load, edit, department assignment");

        vm.CurrentPageKey = "citizens";
        vm.NewCitizenCommand.Execute(null);
        vm.CitizenFirstName = "Deneme"; vm.CitizenLastName = "Vatandaş";
        vm.CitizenNeighborhood = "Test Mahallesi"; vm.CitizenAddress = "Test Sokak";
        await vm.SaveCitizenCommand.ExecuteAsync(null);
        var citizen = (await api.CitizensAsync()).Single();
        vm.SelectedCitizen = vm.Citizens.Single(user => user.Id == citizen.Id);
        for (var i = 0; vm.IsCitizenLoading && i < 100; i++) await Task.Delay(50);
        Require(vm.CitizenAddress == "Test Sokak", "Citizen address did not load.");
        vm.CitizenFirstName = "Güncellendi"; vm.CitizenPhone = "05551112233"; vm.CitizenIsActive = false;
        await vm.SaveCitizenCommand.ExecuteAsync(null);
        var detail = await api.CitizenAsync(citizen.Id);
        Require(detail.FirstName == "Güncellendi" && detail.Phone == "05551112233" && !detail.IsActive,
            "Citizen changes did not persist.");
        vm.SelectedCitizen = vm.Citizens.Single();
        for (var i = 0; vm.IsCitizenLoading && i < 100; i++) await Task.Delay(50);
        Require(vm.CitizenPhone == "05551112233", "Citizen telephone was lost on reselection.");
        vm.CitizenPhone = ""; vm.CitizenEmail = "";
        await vm.SaveCitizenCommand.ExecuteAsync(null);
        vm.NewCitizenCommand.Execute(null);
        vm.CitizenFirstName = "İkinci"; vm.CitizenLastName = "Vatandaş"; vm.CitizenNeighborhood = "Test Mahallesi";
        await vm.SaveCitizenCommand.ExecuteAsync(null);
        Require((await api.CitizensAsync()).Count == 2, "Blank contact fields prevented a second citizen.");
        vm.UiSearchText = "İkinci";
        // Directory search is now debounced and server-side, not an immediate
        // local collection filter. Wait for the actual matching API result.
        for (var i = 0; i < 100 && (vm.Citizens.Count != 1 || vm.Citizens[0].FirstName != "İkinci" || vm.DirectoryBusy); i++)
            await Task.Delay(50);
        Require(vm.CitizensView.Cast<object>().Count() == 1, "Citizen filtering failed.");
        Require(vm.Citizens.Single().FirstName == "İkinci", "Directory returned the wrong search result.");
        vm.UiSearchText = "";
        Console.WriteLine("PASS desktop: citizen create, details, edit, blank contacts, filtering");

        vm.CurrentPageKey = "personnel";
        var neighborhood = await api.CreateNeighborhoodAsync("Yetki Test Mahallesi", "Bayat", "Çorum");
        await vm.LoadManagementUiCommand.ExecuteAsync(null);
        vm.NewPersonCommand.Execute(null);
        vm.NewFirstName = "Muhtar"; vm.NewLastName = "Deneme"; vm.NewEmail = "muhtar@example.com";
        vm.NewPassword = "TemporaryMukh123!"; vm.PersonNeighborhood = neighborhood.Name;
        vm.SelectedRoleOption = vm.AdminRoleOptions.First(option => option.Key == "mukhtar");
        await vm.CreateAdminUserCommand.ExecuteAsync(null);
        var mukhtar = (await api.AdminUsersAsync()).Single(item => item.Email == "muhtar@example.com");
        Require(mukhtar.Neighborhood == neighborhood.Name, "Mukh scope was lost in admin form payload.");
        Console.WriteLine("PASS desktop: mukhtar creation with registered neighborhood scope");

        vm.CurrentPageKey = "departments";
        await vm.LoadManagementUiCommand.ExecuteAsync(null);
        vm.EditingDepartment = vm.Departments.Single(item => item.Id == department.Id);
        vm.DepartmentEditName = "Güncel Test Müdürlüğü"; vm.DepartmentEditCode = "TEST";
        await vm.SaveDepartmentEditCommand.ExecuteAsync(null);
        Require((await api.DepartmentsAsync()).Single(item => item.Id == department.Id).Name == "Güncel Test Müdürlüğü", "Department editing did not persist.");
        Console.WriteLine("PASS desktop: department selection and save");

        vm.ContentItems.Clear(); vm.ContentItems.Add(new ContentItemDto { Id = "fixture", Title = "Aranan Haber", Status = "draft" });
        vm.UiSearchText = "Aranan";
        Require(vm.ContentItemsView.Cast<object>().Count() == 1, "Content search failed.");
        vm.SelectedContentStatus = vm.ContentStatusOptions.First(item => item.Key == "published");
        Require(vm.ContentItemsView.Cast<object>().Count() == 0, "Content status filter failed.");
        Console.WriteLine("PASS desktop: reusable content search and status filtering");
    }

    private static void Authenticate(ApiClient api, string token) =>
        typeof(ApiClient).GetField("_accessToken", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(api, token);
    private static void Require(bool condition, string message) { if (!condition) throw new Exception(message); }
}
