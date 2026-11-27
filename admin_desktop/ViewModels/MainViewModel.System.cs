using System.Collections.ObjectModel;
using System.IO;
using System.Text;
using System.Windows;
using Microsoft.Win32;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    [ObservableProperty] private MunicipalitySettingsDto municipalitySettings = new();
    [ObservableProperty] private string settingsMessage = "";
    [ObservableProperty] private DateTime? reportFromDate;
    [ObservableProperty] private DateTime? reportToDate;
    [ObservableProperty] private string attachmentMessage = "";
    public ObservableCollection<FileMetadataDto> RequestAttachments { get; } = [];
    [ObservableProperty] private DepartmentDto? editingDepartment;
    [ObservableProperty] private string departmentEditName = "";
    [ObservableProperty] private string departmentEditCode = "";
    [ObservableProperty] private bool departmentEditActive = true;
    partial void OnEditingDepartmentChanged(DepartmentDto? value)
    {
        DepartmentEditName = value?.Name ?? ""; DepartmentEditCode = value?.Code ?? "";
        DepartmentEditActive = value?.IsActive ?? true;
    }

    [RelayCommand]
    private async Task SaveDepartmentEditAsync()
    {
        if (EditingDepartment is null) { ManagementMessage = "Düzenlemek için bir müdürlük seçin."; return; }
        try
        {
            await _api.UpdateDepartmentAsync(EditingDepartment.Id, DepartmentEditName.Trim(), DepartmentEditCode.Trim().ToUpperInvariant(), DepartmentEditActive);
            EditingDepartment = null; await LoadManagementUiAsync(); ManagementMessage = "Müdürlük bilgileri kaydedildi.";
        }
        catch (Exception error) { ManagementMessage = error.Message; }
    }
    [RelayCommand]
    private async Task DeleteDepartmentEditAsync()
    {
        if (EditingDepartment is null) return;
        if (MessageBox.Show($"'{EditingDepartment.Name}' müdürlüğü pasif/silinmiş olarak işaretlenecek. Bağlı personelin erişimi etkilenebilir. Onaylıyor musunuz?", "Müdürlük Silme", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteDepartmentAsync(EditingDepartment.Id); EditingDepartment = null; await LoadManagementUiAsync(); ManagementMessage = "Müdürlük yumuşak silindi; eski kayıtlar korunur."; }
        catch (Exception error) { ManagementMessage = error.Message; }
    }

    [RelayCommand]
    private async Task LoadSettingsAsync()
    {
        try { MunicipalitySettings = await _api.SettingsAsync(); SettingsMessage = "Kurum ayarları yüklendi."; }
        catch (Exception error) { SettingsMessage = error.Message; }
    }
    [RelayCommand]
    private async Task SaveSettingsAsync()
    {
        try { MunicipalitySettings = await _api.SaveSettingsAsync(MunicipalitySettings); SettingsMessage = "Kurum ayarları sunucuya kaydedildi."; }
        catch (Exception error) { SettingsMessage = error.Message; }
    }
    [RelayCommand]
    private async Task ExportReportCsvAsync()
    {
        if (ReportFromDate > ReportToDate) { ToastMessage = "Başlangıç tarihi bitişten sonra olamaz."; IsToastVisible = true; return; }
        var dialog = new SaveFileDialog { Filter = "CSV dosyası (*.csv)|*.csv", FileName = $"Bayat-Rapor-{DateTime.Now:yyyyMMdd}.csv" };
        if (dialog.ShowDialog() != true) return;
        try { var csv = await _api.ReportCsvAsync(ReportFromDate, ReportToDate); await File.WriteAllTextAsync(dialog.FileName, csv, new UTF8Encoding(true)); ToastMessage = "Yetki kapsamınızdaki özet rapor CSV olarak kaydedildi."; }
        catch (Exception error) { ToastMessage = error.Message; }
        IsToastVisible = true;
    }
    [RelayCommand]
    private async Task LoadRequestAttachmentsAsync()
    {
        if (SelectedRequest is null) return;
        try
        {
            var items = await _api.RequestAttachmentsAsync(SelectedRequest.Id);
            RequestAttachments.Clear(); foreach (var item in items) RequestAttachments.Add(item);
            AttachmentMessage = items.Count == 0 ? "Bu talebe henüz dosya eklenmemiş." : "Dosyalar yüklendi. Taraması tamamlanmayan dosyalar indirilemez.";
        }
        catch (Exception error) { AttachmentMessage = error.Message; }
    }
    [RelayCommand]
    private async Task UploadRequestAttachmentAsync()
    {
        if (SelectedRequest is null) return;
        var dialog = new OpenFileDialog { Filter = "Desteklenen dosyalar|*.jpg;*.jpeg;*.png;*.pdf", CheckFileExists = true };
        if (dialog.ShowDialog() != true) return;
        try
        {
            var result = await _api.UploadAttachmentAsync(SelectedRequest.Id, dialog.FileName);
            await LoadRequestAttachmentsAsync(); AttachmentMessage = "Dosya kaydedildi. " + result.ScanLabel;
        }
        catch (Exception error) { AttachmentMessage = error.Message; }
    }
    [RelayCommand]
    private async Task DownloadRequestAttachmentAsync(FileMetadataDto file)
    {
        var dialog = new SaveFileDialog { FileName = Path.GetFileName(file.OriginalName), Filter = "Dosya|*.*" };
        if (dialog.ShowDialog() != true) return;
        try { await _api.DownloadAttachmentAsync(file.Id, dialog.FileName); AttachmentMessage = "Dosya kaydedildi."; }
        catch (Exception error) { AttachmentMessage = error.Message; }
    }
    [RelayCommand]
    private async Task DeleteRequestAttachmentAsync(FileMetadataDto file)
    {
        if (MessageBox.Show($"'{file.OriginalName}' dosyası kaldırılacak. Onaylıyor musunuz?", "Dosya Kaldırma", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteAttachmentAsync(file.Id); await LoadRequestAttachmentsAsync(); }
        catch (Exception error) { AttachmentMessage = error.Message; }
    }
}
