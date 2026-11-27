using System.Collections.ObjectModel;
using System.IO;
using System.Windows;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.Views;

namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    private async Task OpenRolePoliciesAsync()
    {
        try { if (_user?.Role != "superAdmin") return; var dialog = new RolePolicyWindow(_api, await _api.RolePoliciesAsync()) { Owner = Application.Current.MainWindow }; dialog.ShowDialog(); }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    public bool IsDemoEnvironment => ClientSecurityPolicy.IsDemo;
    public ObservableCollection<OperationRecordDto> OperationRecords { get; } = [];
    public ObservableCollection<MetricCard> OperationMetrics { get; } = [];
    public ObservableCollection<FileMetadataDto> OperationAttachments { get; } = [];
    [ObservableProperty] private FileMetadataDto? selectedOperationAttachment;
    public IReadOnlyList<OptionItem> OperationStatuses { get; } = [new("", "Tüm durumlar"), new("draft", "Taslak / Bekleyen"), new("pending", "Onay Bekliyor"), new("inProgress", "İşlemde"), new("completed", "Tamamlandı"), new("rejected", "Reddedildi"), new("archived", "Arşiv")];
    public IReadOnlyList<OptionItem> OperationSorts { get; } = [new("newest", "En yeni kayıt"), new("oldest", "En eski kayıt"), new("title", "Başlığa göre"), new("dueAt", "Son tarihe göre")];
    public IReadOnlyList<int> OperationPageSizes { get; } = [10, 20, 50, 100];
    [ObservableProperty] private string operationKind = "incoming";
    [ObservableProperty] private string operationSearch = "";
    [ObservableProperty] private OptionItem operationFilter = new("", "Tüm durumlar");
    [ObservableProperty] private OptionItem operationSort = new("newest", "En yeni kayıt");
    [ObservableProperty] private int operationPageSize = 20;
    [ObservableProperty] private int operationPageNumber = 1;
    [ObservableProperty] private string operationPageLabel = "";
    [ObservableProperty] private string operationMessage = "";
    [ObservableProperty] private bool operationBusy;
    [ObservableProperty] private OperationRecordDto? selectedOperation;
    private int _operationPages = 1;
    private int _operationLoadGeneration;
    public bool CanCreateOperation => HasPermission("operations.create");
    public bool CanEditOperation => HasPermission("operations.update") && SelectedOperation?.Status is "draft" or "rejected";
    public bool CanAssignOperation => HasPermission("operations.assign") && SelectedOperation?.Status is "draft" or "rejected" or "inProgress";
    public bool CanSubmitOperation => HasPermission("operations.submit") && SelectedOperation?.Status is "draft" or "rejected" or "inProgress";
    public bool CanApproveOperation => HasPermission("operations.approve") && SelectedOperation?.Status == "pending" && SelectedOperation.Approvals.FirstOrDefault(item => item.Status == "pending")?.Approver?.Id == _user?.Id;
    public bool CanStartOperation => HasPermission("operations.update") && SelectedOperation?.Status == "draft" && SelectedOperation.AssignedStaff?.Id == _user?.Id;
    public bool CanArchiveOperation => HasPermission("operations.archive") && SelectedOperation is not null && SelectedOperation.Status != "archived";
    public bool CanNoteOperation => HasPermission("operations.update") && SelectedOperation is not null && SelectedOperation.Status != "archived";
    partial void OnSelectedOperationChanged(OperationRecordDto? value) { NotifyOperationActions(); OperationAttachments.Clear(); SelectedOperationAttachment = null; if (value is not null) _ = LoadOperationAttachmentsAsync(value.Id); }
    private async Task LoadOperationAttachmentsAsync(string id)
    {
        try { var files = await _api.OperationAttachmentsAsync(id); if (SelectedOperation?.Id != id || !IsLoggedIn) return; OperationAttachments.Clear(); foreach (var file in files) OperationAttachments.Add(file); }
        catch (Exception error) { if (SelectedOperation?.Id == id) OperationMessage = error.Message; }
    }
    [RelayCommand] private async Task UploadOperationAttachmentAsync()
    {
        var record = SelectedOperation; if (record is null || !HasPermission("files.write")) return;
        var dialog = new Microsoft.Win32.OpenFileDialog { Filter = "Belgeler ve fotoğraflar|*.pdf;*.png;*.jpg;*.jpeg", Multiselect = false }; if (dialog.ShowDialog() != true) return;
        try { var file = await _api.UploadOperationAttachmentAsync(record.Id, dialog.FileName); await LoadOperationAttachmentsAsync(record.Id); OperationMessage = file.ScanLabel; }
        catch (Exception error) { OperationMessage = error.Message; }
    }
    [RelayCommand] private async Task DownloadOperationAttachmentAsync()
    {
        var file = SelectedOperationAttachment; if (file is null) return;
        var dialog = new Microsoft.Win32.SaveFileDialog { FileName = Path.GetFileName(file.OriginalName) }; if (dialog.ShowDialog() != true) return;
        try { await _api.DownloadAttachmentAsync(file.Id, dialog.FileName); OperationMessage = "Dosya indirildi."; }
        catch (Exception error) { OperationMessage = error.Message; }
    }
    [RelayCommand] private async Task DeleteOperationAttachmentAsync()
    {
        var file = SelectedOperationAttachment; if (file is null || SelectedOperation is null) return;
        if (MessageBox.Show("Seçilen eki kayıttan kaldırmak istiyor musunuz? Denetim kaydı korunur.", "Eki kaldır", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteAttachmentAsync(file.Id); await LoadOperationAttachmentsAsync(SelectedOperation.Id); OperationMessage = "Ek kayıttan kaldırıldı."; }
        catch (Exception error) { OperationMessage = error.Message; }
    }
    private void NotifyOperationActions()
    {
        foreach (var name in new[] { nameof(CanCreateOperation), nameof(CanEditOperation), nameof(CanAssignOperation), nameof(CanSubmitOperation), nameof(CanApproveOperation), nameof(CanStartOperation), nameof(CanArchiveOperation), nameof(CanNoteOperation) }) OnPropertyChanged(name);
    }
    private string OperationQuery() => $"kind={Uri.EscapeDataString(OperationKind)}&page={OperationPageNumber}&limit={OperationPageSize}&sort={OperationSort.Key}&search={Uri.EscapeDataString(OperationSearch.Trim())}" + (OperationFilter.Key.Length == 0 ? "" : "&status=" + OperationFilter.Key);
    [RelayCommand] private async Task SearchOperationsAsync() { OperationPageNumber = 1; await RefreshOperationsAsync(); }
    [RelayCommand] private async Task OperationPreviousAsync() { if (OperationPageNumber > 1) { OperationPageNumber--; await RefreshOperationsAsync(); } }
    [RelayCommand] private async Task OperationNextAsync() { if (OperationPageNumber < _operationPages) { OperationPageNumber++; await RefreshOperationsAsync(); } }
    [RelayCommand] private async Task RefreshOperationsAsync()
    {
        var generation = ++_operationLoadGeneration;
        try
        {
            OperationBusy = true; OperationMessage = "Kayıtlar yükleniyor…";
            var selectedId = SelectedOperation?.Id;
            var page = await _api.OperationsAsync(OperationQuery());
            if (generation != _operationLoadGeneration || CurrentViewKind != "operations") return;
            OperationRecords.Clear(); foreach (var item in page.Items) OperationRecords.Add(item);
            SelectedOperation = OperationRecords.FirstOrDefault(item => item.Id == selectedId);
            _operationPages = Math.Max(1, page.Pages);
            OperationPageLabel = $"{page.Total:N0} kayıt · Sayfa {page.Page} / {_operationPages}";
            OperationMetrics.Clear();
            OperationMetrics.Add(new("Tüm kayıtlar", page.Groups.Sum(item => item.Count)));
            foreach (var status in new[] { "pending", "inProgress", "completed" }) OperationMetrics.Add(new(OperationLabels.Status(status), page.Groups.FirstOrDefault(item => item.Key == status)?.Count ?? 0));
            OperationMessage = page.Total == 0 ? "Bu filtrelere uygun kayıt bulunamadı. Filtreyi değiştirin veya yeni kayıt oluşturun." : "Detayları ve işlem geçmişini görmek için bir kayıt seçin.";
            NotifyOperationActions();
        }
        catch (Exception error) { if (generation == _operationLoadGeneration) OperationMessage = error.Message; }
        finally { if (generation == _operationLoadGeneration) OperationBusy = false; }
    }
    [RelayCommand] private async Task NewOperationAsync() => await OpenOperationEditorAsync(null);
    [RelayCommand] private async Task EditOperationAsync() { if (CanEditOperation) await OpenOperationEditorAsync(SelectedOperation); }
    private async Task OpenOperationEditorAsync(OperationRecordDto? record)
    {
        try
        {
            var options = await _api.OperationOptionsAsync();
            var dialog = new OperationFormWindow(OperationKind, options, record, _user?.Role == "staff");
            dialog.Owner = Application.Current.MainWindow;
            dialog.SaveAsync = async payload => { await _api.SaveOperationAsync(record?.Id, payload); };
            if (dialog.ShowDialog() == true) { await RefreshOperationsAsync(); OperationMessage = "Kayıt veritabanına kaydedildi."; }
        }
        catch (Exception error) { OperationMessage = error.Message; }
    }
    [RelayCommand] private async Task OperationActionAsync(string action)
    {
        var record = SelectedOperation; if (record is null || OperationBusy) return;
        try
        {
            var options = await _api.OperationOptionsAsync();
            var dialog = OperationFormWindow.CreateAction(action, options, record);
            dialog.Owner = Application.Current.MainWindow;
            dialog.SaveAsync = async payload =>
            {
                if (payload.Remove("password", out var password)) await _api.ReauthenticateAsync(password?.ToString() ?? "");
                await _api.OperationActionAsync(record.Id, payload);
            };
            if (dialog.ShowDialog() == true) { await RefreshOperationsAsync(); OperationMessage = "İşlem kaydedildi; onay ve geçmiş güncellendi."; }
        }
        catch (Exception error) { OperationMessage = error.Message; }
    }
    [RelayCommand] private async Task ExportOperationsAsync()
    {
        if (!HasPermission("reports.export")) { OperationMessage = "Dışa aktarma yetkiniz bulunmuyor."; return; }
        var dialog = new Microsoft.Win32.SaveFileDialog { Filter = "CSV tablosu (*.csv)|*.csv", FileName = $"{OperationKind}-{DateTime.Now:yyyyMMdd}.csv" };
        if (dialog.ShowDialog() != true) return;
        try { await File.WriteAllBytesAsync(dialog.FileName, await _api.ExportOperationsAsync(OperationQuery())); OperationMessage = "Filtreli kayıtlar CSV olarak kaydedildi."; }
        catch (Exception error) { OperationMessage = error.Message; }
    }
}
