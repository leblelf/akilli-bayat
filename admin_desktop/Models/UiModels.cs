using CommunityToolkit.Mvvm.ComponentModel;

namespace AkilliBayatAdmin.Models;

public sealed partial class NavigationItem : ObservableObject
{
    public required string Section { get; init; }
    public required string Key { get; init; }
    public required string Label { get; init; }
    public required string Icon { get; init; }
    public string QuickLabel => Key switch
    {
        "neighborhoods" => "Mahalleler", "workspace-requests" => "Başvurular",
        "workspace-map" => "Harita", "workspace-tasks" => "Görevler",
        "workspace-inbox" => "Bildirimler", _ => Label
    };
    [ObservableProperty] private bool isActive;
}

public sealed record UiKpi(string Label, string Value, string Change, string Icon, string Tone = "Primary");
public sealed record UiRequest(string TrackingNumber, string Citizen, string Title, string Category,
    string Neighborhood, string Department, string Staff, string Priority, string Status, string Date);
public sealed record UiActivity(string Time, string Title, string Detail, string Tone = "Primary");
public sealed record UiDepartment(string Name, string Manager, string Icon, int Staff, int Open, int Completed, string Average);
public sealed record UiPerson(string Initials, string Name, string Department, string Role, int ActiveTasks,
    int Completed, string Average, string Status);
public sealed record UiContentRow(string Title, string Category, string Date, string EndDate, string Metric, string Status);
public sealed record UiKanbanCard(string Title, string TrackingNumber, string Staff, string Priority, string Neighborhood, string DueDate);
public sealed record UiKanbanColumn(string Title, string Tone, IReadOnlyList<UiKanbanCard> Cards);
public sealed record UiAuditRow(string User, string Role, string Action, string Module, string Description,
    string Date, string Ip, string Result);
public sealed record UiServiceCard(string Title, string Subtitle, string Meta, string Status, string Icon);
