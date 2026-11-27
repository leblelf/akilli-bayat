using System.Collections.ObjectModel;
using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    public ObservableCollection<DepartmentChoice> ManagedDepartmentChoices { get; } = [];
    public bool IsVicePresidentRole => SelectedRoleOption.Key == "vicePresident";
    partial void OnSelectedRoleOptionChanged(OptionItem value) => OnPropertyChanged(nameof(IsVicePresidentRole));
    private void RefreshManagedDepartmentChoices()
    {
        ManagedDepartmentChoices.Clear();
        foreach (var department in Departments)
            ManagedDepartmentChoices.Add(new DepartmentChoice { Id = department.Id, Name = department.Name + (department.IsActive ? "" : " (pasif)"), IsActive = department.IsActive,
                IsSelected = SelectedAdminUser?.ManagedDepartments.Contains(department.Id) == true });
    }
    private string[] SelectedManagedDepartmentIds() => IsVicePresidentRole
        ? ManagedDepartmentChoices.Where(item => item.IsSelected).Select(item => item.Id).ToArray() : [];
    private bool ValidateManagedDepartments()
    {
        if (!IsVicePresidentRole || ManagedDepartmentChoices.Any(item => item.IsSelected) && ManagedDepartmentChoices.Where(item => item.IsSelected).All(item => item.IsActive)) return true;
        ManagementMessage = "Başkan yardımcısı için en az bir etkin sorumlu müdürlük seçin. Pasif müdürlüklerin seçimini kaldırın.";
        return false;
    }
}
