using CommunityToolkit.Mvvm.ComponentModel;
namespace AkilliBayatAdmin.Models;
public sealed partial class DepartmentChoice : ObservableObject
{
    public string Id { get; init; } = "";
    public string Name { get; init; } = "";
    public bool IsActive { get; init; }
    [ObservableProperty] private bool isSelected;
}
