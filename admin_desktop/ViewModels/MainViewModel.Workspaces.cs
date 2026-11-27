using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    private ModuleWorkspace? CurrentWorkspace => ModuleWorkspaces.ForRoute(CurrentPageKey);
    public string WorkspaceTitle => CurrentWorkspace?.Label ?? "";
    public string WorkspaceDescription => CurrentWorkspace?.Tabs.FirstOrDefault(tab => tab.Key == CurrentPageKey)?.Description ?? "";
    public bool HasWorkspace => CurrentWorkspace is not null && CanNavigate(CurrentPageKey);
    public IReadOnlyList<NavigationItem> WorkspaceTabs => CurrentWorkspace?.Tabs.Where(tab => CanNavigate(tab.Key))
        .Select(tab => new NavigationItem { Section = WorkspaceTitle, Key = tab.Key, Label = tab.Label,
            Icon = CurrentWorkspace.Icon, IsActive = tab.Key == CurrentPageKey }).ToArray() ?? [];

    // A workspace never grants a permission. It opens the first existing route
    // the current account may use (e.g. reception opens applications, not requests).
    private string? ResolveWorkspaceRoute(string key) => ModuleWorkspaces.ByKey(key) is { } group
        ? group.Tabs.FirstOrDefault(tab => CanNavigate(tab.Key))?.Key : key;

    partial void OnCurrentPageKeyChanged(string value) { RefreshWorkspaceNavigation(); DirectoryPageNumber = 1; OnPropertyChanged(nameof(IsDirectoryPage)); }

    private void RefreshWorkspaceNavigation()
    {
        var activeKey = CurrentWorkspace?.Key ?? CurrentPageKey;
        foreach (var item in NavigationItems) item.IsActive = item.Key == activeKey;
        OnPropertyChanged(nameof(WorkspaceTitle)); OnPropertyChanged(nameof(WorkspaceDescription));
        OnPropertyChanged(nameof(HasWorkspace)); OnPropertyChanged(nameof(WorkspaceTabs));
        OnPropertyChanged(nameof(SearchPageShortcuts));
    }

    private void AddWorkspaceNavigation(string key)
    {
        var group = ModuleWorkspaces.ByKey(key) ?? throw new ArgumentException("Bilinmeyen hizmet merkezi", nameof(key));
        AddNavigation(group.Section, group.Key, group.Label, group.Icon);
    }

    private NavigationItem? FindWorkspaceShortcut(NavigationItem item, string query)
    {
        if (!CanNavigate(item.Key)) return null;
        if (NormalizeSearch(item.Label).Contains(query)) return item;
        var group = ModuleWorkspaces.ByKey(item.Key);
        var tab = group?.Tabs.FirstOrDefault(tab => CanNavigate(tab.Key)
            && NormalizeSearch(tab.Label + " " + tab.Description).Contains(query));
        return tab is null ? null : new NavigationItem { Section = item.Section, Key = tab.Key,
            Label = item.Label + " · " + tab.Label, Icon = item.Icon };
    }
}
