using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    public bool IsDirectoryPage => CurrentPageKey is "personnel" or "citizens";
    public IReadOnlyList<OptionItem> DirectoryStates { get; } = [new("", "Tüm hesaplar"), new("true", "Aktif hesaplar"), new("false", "Pasif hesaplar")];
    public IReadOnlyList<OptionItem> DirectorySorts { get; } = [new("newest", "En yeni kayıt"), new("oldest", "En eski kayıt"), new("name", "Ad soyada göre")];
    public IReadOnlyList<int> DirectorySizes { get; } = [10, 20, 50, 100];
    [ObservableProperty] private OptionItem directoryState = new("", "Tüm hesaplar");
    [ObservableProperty] private OptionItem directorySort = new("newest", "En yeni kayıt");
    [ObservableProperty] private int directorySize = 20;
    [ObservableProperty] private int directoryPageNumber = 1;
    [ObservableProperty] private string directoryPageLabel = "";
    [ObservableProperty] private bool directoryBusy;
    private int _directoryPages = 1, _directoryGeneration, _directorySearchGeneration;
    partial void OnDirectoryStateChanged(OptionItem value) => ReloadDirectory();
    partial void OnDirectorySortChanged(OptionItem value) => ReloadDirectory();
    partial void OnDirectorySizeChanged(int value) => ReloadDirectory();
    private void ReloadDirectory() { DirectoryPageNumber = 1; if (IsLoggedIn && IsDirectoryPage) _ = LoadDirectoryPageAsync(); }
    private async Task SearchDirectoryAsync()
    {
        var generation = ++_directorySearchGeneration;
        await Task.Delay(300);
        if (generation == _directorySearchGeneration && IsDirectoryPage && IsLoggedIn) ReloadDirectory();
    }
    [RelayCommand] private async Task PreviousDirectoryAsync() { if (!DirectoryBusy && DirectoryPageNumber > 1) { DirectoryPageNumber--; await LoadDirectoryPageAsync(); } }
    [RelayCommand] private async Task NextDirectoryAsync() { if (!DirectoryBusy && DirectoryPageNumber < _directoryPages) { DirectoryPageNumber++; await LoadDirectoryPageAsync(); } }
    private async Task LoadDirectoryPageAsync()
    {
        var generation = ++_directoryGeneration; var page = CurrentPageKey; var user = _user?.Id;
        bool Current() => generation == _directoryGeneration && CurrentPageKey == page && user == _user?.Id;
        DirectoryBusy = true; ManagementMessage = "Kayıtlar yükleniyor...";
        try
        {
            var route = page == "citizens" ? "citizens" : _user?.Role == "superAdmin" ? "users" : "staff";
            var result = await _api.DirectoryPageAsync(route, DirectoryPageNumber, DirectorySize, UiSearchText, DirectoryState.Key, DirectorySort.Key);
            if (!Current()) return;
            _directoryPages = Math.Max(1, result.Pages);
            if (DirectoryPageNumber > _directoryPages) { DirectoryPageNumber = _directoryPages; await LoadDirectoryPageAsync(); return; }
            var target = page == "citizens" ? Citizens : AdminUsers;
            target.Clear(); foreach (var item in result.Items) target.Add(item);
            DirectoryPageLabel = $"{result.Total} kayıt · {DirectoryPageNumber} / {_directoryPages}. sayfa";
            ManagementMessage = result.Items.Count == 0 ? "Bu filtrelere uygun kayıt bulunamadı." : "Kayıtlar sunucudan yüklendi.";
        }
        catch (Exception error) { if (Current()) ManagementMessage = error.Message; }
        finally { if (generation == _directoryGeneration) DirectoryBusy = false; }
    }
}
