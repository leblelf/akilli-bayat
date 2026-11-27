using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Diagnostics;
using System.Windows.Data;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    [ObservableProperty] private MunicipalityInfoDto municipalityInfo = new();
    [ObservableProperty] private string websiteSyncMessage = "";
    [ObservableProperty] private string officialResourceSearch = "";
    public ObservableCollection<OfficialResourceDto> OfficialResources { get; } = [];
    public ICollectionView OfficialResourcesView
    {
        get
        {
            var view = CollectionViewSource.GetDefaultView(OfficialResources);
            view.Filter = item => item is OfficialResourceDto resource &&
                (string.IsNullOrWhiteSpace(OfficialResourceSearch) ||
                 (resource.Title + " " + resource.Category).Contains(OfficialResourceSearch, StringComparison.CurrentCultureIgnoreCase));
            return view;
        }
    }
    partial void OnOfficialResourceSearchChanged(string value) => CollectionViewSource.GetDefaultView(OfficialResources).Refresh();

    [RelayCommand]
    private async Task LoadMunicipalityInfoAsync()
    {
        try
        {
            MunicipalityInfo = await _api.MunicipalityInfoAsync();
            OfficialResources.Clear();
            foreach (var resource in MunicipalityInfo.Resources.OrderBy(item => item.Category).ThenBy(item => item.Title))
                OfficialResources.Add(resource);
        }
        catch (Exception error) { WebsiteSyncMessage = error.Message; }
    }

    [RelayCommand]
    private async Task SyncWebsiteAsync()
    {
        WebsiteSyncMessage = "Resmî sitedeki haberler ve belediye bilgileri kontrol ediliyor. Bu işlem yaklaşık bir dakika sürebilir…";
        try
        {
            var result = await _api.SyncWebsiteAsync();
            await LoadMunicipalityInfoAsync();
            WebsiteSyncMessage = $"{result.Created} yeni kayıt eklendi, {result.Updated} kayıt güncellendi. {result.Preserved} mevcut kayıt korundu.";
            if (result.Warnings.Count > 0) WebsiteSyncMessage += $" {result.Warnings.Count} sayfaya ulaşılamadı; mevcut bilgiler korundu.";
        }
        catch (Exception error) { WebsiteSyncMessage = error.Message; }
    }

    [RelayCommand]
    private void OpenOfficialResource(string? url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            !new[] { "www.corumbayat.bel.tr", "corumbayat.bel.tr", "online.corumbayat.bel.tr", "www.cimer.gov.tr" }.Contains(uri.Host))
        { ToastMessage = "Kaynak bağlantısı geçerli değil."; IsToastVisible = true; return; }
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private void OpenContentSource(ContentItemDto? item) => OpenOfficialResource(item?.Source?.Url);
}
