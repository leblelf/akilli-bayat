using System.Collections.ObjectModel;
using System.Globalization;
using System.Text;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    private int _searchGeneration, _searchPages = 1;
    private string _appliedSearchQuery = "";
    public ObservableCollection<SearchResultDto> GlobalSearchResults { get; } = [];
    public ObservableCollection<OptionItem> SearchDepartments { get; } = [new("", "Tüm müdürlükler")];
    public IReadOnlyList<OptionItem> SearchKindOptions => new[] { new OptionItem("all", "Tüm kayıt türleri"), new("request", "Vatandaş Talepleri") }
        .Concat(new[] { "application", "incoming", "outgoing", "task", "animal", "veterinary", "agriculture", "tourism" }
            .Select(kind => new OptionItem(kind, OperationLabels.Kind(kind))))
        .Where(option => option.Key == "all" || CanNavigate(option.Key == "request" ? "requests" : "op-" + option.Key)).ToArray();
    public IReadOnlyList<OptionItem> SearchStateOptions { get; } = [new("all", "Tüm durumlar"), new("waiting", "Bekleyen / İncelenen"), new("active", "İşlemde"), new("completed", "Tamamlandı"), new("rejected", "Reddedildi / İptal"), new("archived", "Arşivlendi")];
    public IReadOnlyList<OptionItem> SearchPriorityOptions { get; } = [new("all", "Tüm öncelikler"), new("normal", "Normal / Düşük"), new("high", "Yüksek"), new("critical", "Kritik")];
    public IReadOnlyList<OptionItem> SearchAssignmentOptions { get; } = [new("all", "Tüm görevlendirmeler"), new("mine", "Bana atananlar"), new("unassigned", "Personel atanmamış"), new("assigned", "Personel atanmış")];
    public IReadOnlyList<OptionItem> SearchSortOptions { get; } = [new("newest", "En yeni kayıt"), new("oldest", "En eski kayıt"), new("title", "Başlık (A–Z)")];
    public IReadOnlyList<int> SearchPageSizes { get; } = [10, 20, 50];
    [ObservableProperty] private OptionItem searchKind = new("all", "Tüm kayıt türleri");
    [ObservableProperty] private OptionItem searchState = new("all", "Tüm durumlar");
    [ObservableProperty] private OptionItem searchPriority = new("all", "Tüm öncelikler");
    [ObservableProperty] private OptionItem searchAssignment = new("all", "Tüm görevlendirmeler");
    [ObservableProperty] private OptionItem searchDepartment = new("", "Tüm müdürlükler");
    [ObservableProperty] private OptionItem searchSort = new("newest", "En yeni kayıt");
    [ObservableProperty] private string searchNeighborhood = "";
    [ObservableProperty] private DateTime? searchFrom;
    [ObservableProperty] private DateTime? searchTo;
    [ObservableProperty] private int searchPageSize = 20;
    [ObservableProperty] private int searchPageNumber = 1;
    [ObservableProperty] private bool globalSearchBusy;
    [ObservableProperty] private bool globalSearchFailed;
    [ObservableProperty] private string globalSearchMessage = "Bir kelime girin veya filtre seçerek Ara düğmesine basın.";
    [ObservableProperty] private string globalSearchPageLabel = "Henüz arama yapılmadı";
    [ObservableProperty] private string appliedSearchLabel = "";
    [ObservableProperty] private SearchResultDto? selectedSearchResult;
    public bool GlobalSearchEmpty => !GlobalSearchBusy && !GlobalSearchFailed && GlobalSearchResults.Count == 0;
    public bool CanSearchPrevious => !GlobalSearchBusy && !GlobalSearchFailed && SearchPageNumber > 1;
    public bool CanSearchNext => !GlobalSearchBusy && !GlobalSearchFailed && SearchPageNumber < _searchPages;
    public IEnumerable<NavigationItem> SearchPageShortcuts => string.IsNullOrWhiteSpace(GlobalSearchText) ? [] : NavigationItems
        .Where(item => item.Key != "search")
        .Select(item => FindWorkspaceShortcut(item, NormalizeSearch(GlobalSearchText.Trim())))
        .OfType<NavigationItem>().Take(6);
    private static string NormalizeSearch(string value) => string.Concat(value.ToLower(new CultureInfo("tr-TR")).Replace('ı', 'i')
        .Normalize(NormalizationForm.FormD).Where(character => CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark));
    partial void OnGlobalSearchTextChanged(string value) => OnPropertyChanged(nameof(SearchPageShortcuts));
    partial void OnGlobalSearchBusyChanged(bool value) => NotifySearchState();
    partial void OnGlobalSearchFailedChanged(bool value) => NotifySearchState();
    private void NotifySearchState()
    {
        OnPropertyChanged(nameof(GlobalSearchEmpty)); OnPropertyChanged(nameof(CanSearchPrevious)); OnPropertyChanged(nameof(CanSearchNext));
    }

    private string BuildGlobalSearchQuery()
    {
        if (SearchFrom?.Date > SearchTo?.Date) throw new InvalidOperationException("Başlangıç tarihi bitiş tarihinden sonra olamaz.");
        if (GlobalSearchText.Trim().Length > 120 || SearchNeighborhood.Trim().Length > 120) throw new InvalidOperationException("Arama metni ve mahalle en fazla 120 karakter olabilir.");
        var values = new Dictionary<string, string>
        {
            ["search"] = GlobalSearchText.Trim(), ["kind"] = SearchKind.Key, ["state"] = SearchState.Key,
            ["priority"] = SearchPriority.Key, ["assignment"] = SearchAssignment.Key, ["sort"] = SearchSort.Key,
            ["limit"] = SearchPageSize.ToString(CultureInfo.InvariantCulture),
        };
        if (SearchDepartment.Key.Length > 0) values["department"] = SearchDepartment.Key;
        if (SearchNeighborhood.Trim().Length > 0) values["neighborhood"] = SearchNeighborhood.Trim();
        // The selected end date includes the whole local day, not just midnight.
        if (SearchFrom is { } from) values["from"] = DateTime.SpecifyKind(from.Date, DateTimeKind.Local).ToUniversalTime().ToString("O");
        if (SearchTo is { } to) values["until"] = DateTime.SpecifyKind(to.Date.AddDays(1), DateTimeKind.Local).ToUniversalTime().ToString("O");
        return string.Join("&", values.Select(pair => pair.Key + "=" + Uri.EscapeDataString(pair.Value)));
    }

    [RelayCommand(AllowConcurrentExecutions = true)]
    private async Task RunGlobalSearchAsync()
    {
        if (!CanNavigate("search")) { ErrorMessage = "Arama için önce yetkili hesabınızla giriş yapın ve hesap güvenliğini tamamlayın."; return; }
        NavigateUi("search");
        try
        {
            _appliedSearchQuery = BuildGlobalSearchQuery(); SearchPageNumber = 1;
            AppliedSearchLabel = string.IsNullOrWhiteSpace(GlobalSearchText) ? "Arama metni yok · Seçili filtrelerdeki tüm kayıtlar" : $"Aranan: {GlobalSearchText.Trim()}";
            await LoadGlobalSearchPageAsync();
        }
        catch (Exception error) { ++_searchGeneration; GlobalSearchBusy = false; GlobalSearchResults.Clear(); GlobalSearchFailed = true; GlobalSearchMessage = error.Message; }
    }

    private async Task LoadGlobalSearchPageAsync()
    {
        var generation = ++_searchGeneration; var userId = _user?.Id;
        bool Current() => generation == _searchGeneration && IsLoggedIn && _user?.Id == userId && CurrentViewKind == "search";
        try
        {
            GlobalSearchBusy = true; GlobalSearchFailed = false; GlobalSearchMessage = "Yetkiniz dahilindeki kayıtlar aranıyor…";
            GlobalSearchResults.Clear(); SelectedSearchResult = null;
            var result = await _api.GlobalSearchAsync(_appliedSearchQuery + "&page=" + SearchPageNumber);
            if (!Current()) return;
            _searchPages = Math.Max(1, result.Pages);
            if (SearchPageNumber > _searchPages) { SearchPageNumber = _searchPages; await LoadGlobalSearchPageAsync(); return; }
            foreach (var row in result.Items) GlobalSearchResults.Add(row);
            GlobalSearchPageLabel = $"{result.Total:N0} kayıt · Sayfa {result.Page} / {_searchPages}";
            GlobalSearchMessage = result.Total == 0 ? "Bu arama ve filtrelere uygun kayıt bulunamadı. Kelimeyi kısaltabilir veya filtreleri temizleyebilirsiniz."
                : "Kaydı açmak için Görüntüle düğmesine basın veya satıra çift tıklayın.";
        }
        catch (Exception error) { if (Current()) { GlobalSearchFailed = true; GlobalSearchPageLabel = "Arama tamamlanamadı"; GlobalSearchMessage = error.Message; } }
        finally { if (generation == _searchGeneration) { GlobalSearchBusy = false; NotifySearchState(); } }
    }

    private async Task LoadSearchDepartmentsAsync()
    {
        OnPropertyChanged(nameof(SearchKindOptions)); OnPropertyChanged(nameof(SearchPageShortcuts));
        if (!HasPermission("departments.read")) return;
        var user = _user;
        try
        {
            var items = await _api.DepartmentsAsync();
            if (!IsLoggedIn || !ReferenceEquals(user, _user) || CurrentViewKind != "search") return;
            var key = SearchDepartment.Key;
            SearchDepartments.Clear(); SearchDepartments.Add(new("", "Tüm müdürlükler"));
            foreach (var item in items.OrderBy(item => item.Name)) SearchDepartments.Add(new(item.Id, item.Name));
            SearchDepartment = SearchDepartments.FirstOrDefault(item => item.Key == key) ?? SearchDepartments[0];
        }
        catch { /* Search remains usable if the optional department directory is unavailable. */ }
    }
    [RelayCommand] private async Task SearchPreviousAsync() { if (CanSearchPrevious) { SearchPageNumber--; await LoadGlobalSearchPageAsync(); } }
    [RelayCommand] private async Task SearchNextAsync() { if (CanSearchNext) { SearchPageNumber++; await LoadGlobalSearchPageAsync(); } }
    [RelayCommand] private async Task ClearSearchFiltersAsync()
    {
        ResetSearchFilters(); await RunGlobalSearchAsync();
    }
    private void ResetSearchFilters()
    {
        SearchKind = SearchKindOptions[0]; SearchState = SearchStateOptions[0]; SearchPriority = SearchPriorityOptions[0];
        SearchAssignment = SearchAssignmentOptions[0]; SearchDepartment = SearchDepartments[0]; SearchSort = SearchSortOptions[0];
        SearchNeighborhood = ""; SearchFrom = SearchTo = null; SearchPageSize = 20;
    }
    [RelayCommand] private async Task OpenSearchResultAsync(SearchResultDto? item)
    {
        if (item is null || !CanNavigate(item.Kind == "request" ? "requests" : "op-" + item.Kind)) return;
        var userId = _user?.Id; var generation = _searchGeneration;
        try
        {
            if (item.Kind == "request")
            {
                var record = await _api.RequestAsync(item.Id);
                if (generation != _searchGeneration || !IsLoggedIn || _user?.Id != userId || CurrentViewKind != "search") return;
                NavigateUi("requests"); await OpenRequestDetailAsync(record);
            }
            else
            {
                var record = await _api.OperationAsync(item.Id);
                if (generation != _searchGeneration || !IsLoggedIn || _user?.Id != userId || CurrentViewKind != "search") return;
                NavigateUi("op-" + record.Kind); OperationSearch = record.Number;
                await RefreshOperationsAsync();
                if (IsLoggedIn && _user?.Id == userId && CurrentPageKey == "op-" + record.Kind) SelectedOperation = OperationRecords.FirstOrDefault(row => row.Id == record.Id);
            }
        }
        catch (Exception error) { if (generation == _searchGeneration) { GlobalSearchFailed = true; GlobalSearchMessage = error.Message; } }
    }
    private void ClearGlobalSearch()
    {
        ++_searchGeneration; GlobalSearchResults.Clear(); SearchDepartments.Clear(); SearchDepartments.Add(new("", "Tüm müdürlükler"));
        GlobalSearchText = ""; ResetSearchFilters(); SelectedSearchResult = null;
        SearchPageNumber = _searchPages = 1; _appliedSearchQuery = AppliedSearchLabel = "";
        GlobalSearchBusy = GlobalSearchFailed = false;
        GlobalSearchPageLabel = "Henüz arama yapılmadı"; GlobalSearchMessage = "Bir kelime girin veya filtre seçerek Ara düğmesine basın.";
        NotifySearchState();
    }
}
