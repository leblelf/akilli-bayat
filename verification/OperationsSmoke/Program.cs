using System.Text.Json;
using System.Windows;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Models;
internal static class Program
{
    [STAThread] static int Main()
    {
        var app = new Application(); var result = 1;
        app.Startup += async (_, _) => { try { await Verify(); result = 0; } catch (Exception error) { Console.Error.WriteLine(error); } finally { app.Shutdown(); } }; app.Run(); return result;
    }
    static void Require(bool value, string reason) { if (!value) throw new Exception(reason); }
    static async Task Verify()
    {
        var credentials = JsonSerializer.Deserialize<JsonElement>(Environment.GetEnvironmentVariable("BAYAT_OPERATION_TEST_ACCOUNTS") ?? throw new Exception("Isolated test credentials required."));
        var passwords = Enumerable.Range(0, credentials.GetArrayLength()).ToDictionary(index => index, index => credentials[index].GetProperty("password").GetString()!);
        async Task<ApiClient> Login(int index) { var api = new ApiClient(); var user = await api.LoginAsync(credentials[index].GetProperty("email").GetString()!, passwords[index], false); if (user.MustChangePassword) { var next = passwords[index] + "2"; await api.UpdatePasswordAsync(passwords[index], next); passwords[index] = next; } return api; }
        using var admin = await Login(0); var options = await admin.OperationOptionsAsync(); Require(options.Departments.Count == 15, "Department JSON mapping");
        foreach (var kind in new[] { "application", "incoming", "outgoing", "task", "animal", "veterinary", "agriculture", "tourism" })
        {
            var page = await admin.OperationsAsync("kind=" + kind); Require(page.Total > 0 && page.Items.Count > 0 && page.Items.All(item => item.Department is not null), "Record DTO mapping: " + kind);
        }
        var map = await admin.FieldMapAsync(); Require(map.GetProperty("total").GetInt32() == 200, "Map API contract");
        using var registry = await Login(33); var regOptions = await registry.OperationOptionsAsync();
        var created = await registry.SaveOperationAsync(null, new { kind = "incoming", title = "Masaüstü otomatik kabul kaydı", description = "Yalnız geçici veritabanında çalışan masaüstü kabul testi.", department = regOptions.Departments.Single().Id, details = new { correspondent = "Kurgusal Kurum", documentDate = DateTime.UtcNow.ToString("O"), confidentiality = "normal" } });
        var edited = await registry.SaveOperationAsync(created.Id, new { revision = created.Revision, title = "Düzenlenmiş masaüstü evrakı" });
        var manager = regOptions.Approvers.Single(item => item.Role == "manager");
        await registry.OperationActionAsync(created.Id, new { action = "submit", revision = edited.Revision, approvers = new[] { manager.Id } });
        using var managerApi = await Login(8); await managerApi.ReauthenticateAsync(passwords[8]);
        var managerInbox = await managerApi.InboxAsync();
        var workflowNotice = managerInbox.Items.FirstOrDefault(item => item.LinkedPage == "operations/" + created.Id);
        Require(workflowNotice is not null && workflowNotice.CanOpenRelated, "Workflow notification DTO and link");
        await managerApi.MarkInboxReadAsync([workflowNotice!.Id]);
        Require((await managerApi.InboxAsync()).Items.Single(item => item.Id == workflowNotice.Id).IsRead, "Persistent inbox read acknowledgement");
        var completed = await managerApi.OperationActionAsync(created.Id, new { action = "approve", revision = edited.Revision + 1 });
        Require(completed.Status == "completed" && completed.History.Count == 4, "Desktop create/edit/approval workflow");
        using var vm = new MainViewModel(); vm.InitializeUi(); vm.Identifier = credentials[0].GetProperty("email").GetString()!; vm.RememberMe = false;
        await vm.LoginAsync(passwords[0]); Require(vm.IsLoggedIn, "ViewModel login failed: " + vm.ErrorMessage);
        await ReleaseScreenshots.Capture(vm, "dashboard");
        foreach (var group in ModuleWorkspaces.All)
        {
            vm.NavigateUiCommand.Execute(group.Key);
            Require(vm.CurrentPageKey == group.Tabs[0].Key && vm.NavigationItems.Single(item => item.IsActive).Key == group.Key, "Workspace entry route: " + group.Key);
            foreach (var tab in group.Tabs)
            {
                vm.NavigateUiCommand.Execute(tab.Key);
                Require(vm.WorkspaceTabs.Single(item => item.IsActive).Key == tab.Key, "Workspace child route: " + tab.Key);
                if (vm.CurrentViewKind == "operations")
                {
                    await vm.RefreshOperationsCommand.ExecuteAsync(null);
                    Require(vm.OperationRecords.Count > 0 && vm.OperationRecords.All(item => "op-" + item.Kind == tab.Key), "Wrong operation type after tab switch: " + tab.Key);
                }
                if (vm.CurrentViewKind == "services")
                {
                    await vm.LoadContentCommand.ExecuteAsync(null);
                    Require(!vm.ShowErrorState && vm.ContentItems.All(item => item.Type == (tab.Key == "animals" ? "streetAnimal" : tab.Key)), "Wrong public content after tab switch: " + tab.Key);
                }
            }
        }
        vm.NavigateUiCommand.Execute("personnel"); vm.DirectorySize = 10; await vm.LoadManagementUiCommand.ExecuteAsync(null);
        Require(vm.AdminUsers.Count == 10 && vm.DirectoryPageNumber == 1, "Directory first page");
        var directoryIds = vm.AdminUsers.Select(item => item.Id).ToArray();
        await vm.NextDirectoryCommand.ExecuteAsync(null);
        Require(vm.DirectoryPageNumber == 2 && !vm.AdminUsers.Any(item => directoryIds.Contains(item.Id)), "Directory pagination overlap");
        await ReleaseScreenshots.Capture(vm, "personnel");
        vm.DirectorySize = 100; await vm.LoadManagementUiCommand.ExecuteAsync(null);
        var vice = vm.AdminUsers.Single(item => item.Role == "vicePresident"); vm.SelectedAdminUser = vice;
        Require(vm.IsVicePresidentRole && vm.ManagedDepartmentChoices.Count(item => item.IsSelected) == 6, "Managed department form selection");
        foreach (var choice in vm.ManagedDepartmentChoices) choice.IsSelected = false;
        foreach (var choice in vm.ManagedDepartmentChoices.Take(2)) choice.IsSelected = true;
        await vm.SaveAdminUserCommand.ExecuteAsync(null);
        var savedVice = (await admin.AdminUsersAsync()).Single(item => item.Id == vice.Id);
        Require(savedVice.ManagedDepartments.Count == 2, "Multi-department form update persisted: " + vm.ManagementMessage);
        vm.SelectedAdminUser = savedVice; Require(vm.ManagedDepartmentChoices.Count(item => item.IsSelected) == 2, "Saved department selection reload");
        vm.NavigateUiCommand.Execute("inbox"); await vm.RefreshInboxCommand.ExecuteAsync(null);
        Require(vm.CurrentViewKind == "inbox" && vm.InboxItems.Count > 0 && vm.UnreadInboxCount > 0, "Inbox navigation/badge binding");
        await vm.MarkInboxReadCommand.ExecuteAsync(vm.InboxItems.First(item => !item.IsRead));
        vm.NavigateUiCommand.Execute("op-incoming"); await vm.RefreshOperationsCommand.ExecuteAsync(null);
        Require(vm.OperationRecords.Count > 0 && vm.OperationMetrics.Count == 4, "ViewModel list/KPI binding");
        vm.SelectedOperation = vm.OperationRecords.First(); Require(vm.SelectedOperation.DepartmentName.Length > 0, "Detail binding");
        var searchableNumber = vm.SelectedOperation.Number;
        vm.GlobalSearchText = searchableNumber;
        await vm.RunGlobalSearchCommand.ExecuteAsync(null);
        Require(vm.CurrentViewKind == "search" && vm.GlobalSearchResults.Count == 1 && vm.GlobalSearchResults[0].Number == searchableNumber, "Global search navigation/DTO/number matching: " + vm.GlobalSearchMessage);
        await vm.OpenSearchResultCommand.ExecuteAsync(vm.GlobalSearchResults[0]);
        Require(vm.CurrentViewKind == "operations" && vm.SelectedOperation?.Number == searchableNumber, "Global result opens real operation detail");
        Require(vm.NavigationItems.Single(item => item.IsActive).Key == "workspace-documents" && vm.WorkspaceTabs.Single(item => item.IsActive).Key == "op-incoming", "Search deep link lost consolidated tab state");
        vm.GlobalSearchText = ""; vm.SearchPageSize = 10;
        await vm.RunGlobalSearchCommand.ExecuteAsync(null);
        Require(vm.GlobalSearchResults.Count == 10 && vm.CanSearchNext && !vm.CanSearchPrevious, "Global search page controls");
        var firstSearchIds = vm.GlobalSearchResults.Select(item => item.Id).ToArray();
        await vm.SearchNextCommand.ExecuteAsync(null);
        Require(vm.SearchPageNumber == 2 && vm.CanSearchPrevious && !vm.GlobalSearchResults.Any(item => firstSearchIds.Contains(item.Id)), "Global pagination overlap");
        vm.SearchFrom = new DateTime(2026, 11, 14); vm.SearchTo = new DateTime(2026, 11, 13);
        await vm.RunGlobalSearchCommand.ExecuteAsync(null);
        Require(vm.GlobalSearchFailed && vm.GlobalSearchResults.Count == 0 && vm.GlobalSearchMessage.Contains("Başlangıç"), "Date range validation");
        await vm.ClearSearchFiltersCommand.ExecuteAsync(null);
        Require(!vm.GlobalSearchFailed && vm.SearchPageNumber == 1 && vm.SearchFrom is null && vm.SearchTo is null && vm.GlobalSearchResults.Count > 0, "Clear filters resets query/page/date state");
        await vm.LogoutCommand.ExecuteAsync(null); Require(vm.OperationRecords.Count == 0 && vm.SelectedOperation is null && vm.InboxItems.Count == 0 && vm.UnreadInboxCount == 0 && vm.ManagedDepartmentChoices.Count == 0, "Logout leaked prior operation/inbox/scope data");
        Require(vm.GlobalSearchResults.Count == 0 && vm.GlobalSearchText == "" && vm.SearchDepartments.Count == 1, "Logout leaked search data");
        Console.WriteLine("PASS desktop operations: real login, 8 domain DTOs, create/edit, ordered approval, map contract, inbox/read DTOs and navigation, vice-president multi-department save/reload, KPI and logout clearing. Disposable database only.");
    }
}
