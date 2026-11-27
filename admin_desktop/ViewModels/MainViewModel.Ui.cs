using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Windows;
using System.Windows.Data;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    public string AppVersionLabel => $"v{typeof(MainViewModel).Assembly.GetName().Version?.ToString(3)} • Güvenli belediye yönetimi";
    [ObservableProperty] private string currentPageKey = "dashboard";
    [ObservableProperty] private string currentPageTitle = "Genel Bakış";
    [ObservableProperty] private string currentPageSubtitle = "Bayat Belediyesi hizmet ve operasyon özeti";
    [ObservableProperty] private string currentViewKind = "dashboard";
    [ObservableProperty] private string breadcrumb = "Genel / Genel Bakış";
    [ObservableProperty] private bool isSidebarCollapsed;
    [ObservableProperty] private bool isRequestDetailOpen;
    [ObservableProperty] private bool isMapDrawerOpen;
    [ObservableProperty] private bool isKanbanView = true;
    [ObservableProperty] private bool isToastVisible;
    [ObservableProperty] private string toastMessage = "";
    [ObservableProperty] private string globalSearchText = "";
    [ObservableProperty] private string uiSearchText = "";
    [ObservableProperty] private string selectedDateRange = "Son 30 Gün";
    [ObservableProperty] private string selectedModuleTab = "Tümü";
    [ObservableProperty] private OptionItem selectedContentStatus = new("", "Tüm durumlar");
    [ObservableProperty] private bool showLoadingState;
    [ObservableProperty] private bool showEmptyState;
    [ObservableProperty] private bool showErrorState;
    [ObservableProperty] private ContentItemDto? selectedContent;
    [ObservableProperty] private bool isContentEditorOpen;
    [ObservableProperty] private string notificationTitle = "";
    [ObservableProperty] private string notificationMessage = "";
    [ObservableProperty] private OptionItem selectedNotificationTarget = new("all", "Tüm Vatandaşlar");
    [ObservableProperty] private DateTime notificationSchedule = DateTime.Now;
    [ObservableProperty] private bool notificationIsCritical;
    [ObservableProperty] private string reportRequestTotal = "0";
    [ObservableProperty] private string reportCitizenTotal = "0";
    [ObservableProperty] private string reportContentTotal = "0";
    [ObservableProperty] private int criticalRequestCount;
    [ObservableProperty] private string averageResolution = "Veri yok";
    public ObservableCollection<CountRow> DashboardNeighborhoodRows { get; } = [];
    public ObservableCollection<CountRow> DashboardTrendRows { get; } = [];
    public System.Windows.Media.PointCollection DashboardTrendPoints { get; } = [];

    public ObservableCollection<NavigationItem> NavigationItems { get; } = [];
    public ObservableCollection<UiKpi> UiKpis { get; } = [];
    public ObservableCollection<UiRequest> UiRequests { get; } = [];
    public ObservableCollection<UiActivity> UiActivities { get; } = [];
    public ObservableCollection<UiDepartment> UiDepartments { get; } = [];
    public ObservableCollection<UiPerson> UiPeople { get; } = [];
    public ObservableCollection<UiContentRow> UiContentRows { get; } = [];
    public ObservableCollection<UiKanbanColumn> UiKanban { get; } = [];
    public ObservableCollection<UiAuditRow> UiAuditRows { get; } = [];
    public ObservableCollection<UiServiceCard> UiServiceCards { get; } = [];
    public ObservableCollection<ContentItemDto> ContentItems { get; } = [];
    public ObservableCollection<CountRow> ReportStatusRows { get; } = [];
    public ObservableCollection<CountRow> ReportNeighborhoodRows { get; } = [];
    public ICollectionView AdminUsersView => CreateFilteredView(AdminUsers, item =>
        item is AdminUser);
    public ICollectionView CitizensView => CreateFilteredView(Citizens, item =>
        item is AdminUser);
    public ICollectionView NeighborhoodsView => CreateFilteredView(Neighborhoods, item =>
        item is NeighborhoodDto neighborhood && MatchesSearch(neighborhood.Name, neighborhood.LocationDisplay, string.Join(" ", neighborhood.Streets.Select(street => street.Name))));
    public ICollectionView DepartmentsView => CreateFilteredView(UiDepartments, item =>
        item is UiDepartment department && MatchesSearch(department.Name, department.Manager));
    public ICollectionView TaskRequestsView => CreateFilteredView(Requests, item =>
        item is MunicipalityRequestDto request && MatchesSearch(request.Title, request.TrackingNumber, request.AssignedStaffName, request.Neighborhood, request.UrgencyDisplay));
    public IReadOnlyList<OptionItem> ContentStatusOptions { get; } = [new("", "Tüm durumlar"), new("published", "Yayında"), new("draft", "Taslak"), new("scheduled", "Planlanmış"), new("archived", "Arşiv")];
    public ICollectionView ContentItemsView => CreateFilteredView(ContentItems, item =>
        item is ContentItemDto content && MatchesSearch(content.Title, content.Summary, content.Body, content.Category) &&
        (string.IsNullOrEmpty(SelectedContentStatus.Key) || content.Status == SelectedContentStatus.Key));
    public ICollectionView AuditRowsView => CreateFilteredView(UiAuditRows, item =>
        item is UiAuditRow audit && MatchesSearch(audit.User, audit.Action, audit.Module, audit.Role, audit.Ip));
    partial void OnSelectedContentStatusChanged(OptionItem value) => ContentItemsView.Refresh();

    private ICollectionView CreateFilteredView(object collection, Predicate<object> filter)
    {
        var view = CollectionViewSource.GetDefaultView(collection);
        view.Filter = filter;
        return view;
    }
    private bool MatchesSearch(params string[] values) => string.IsNullOrWhiteSpace(UiSearchText) ||
        values.Any(value => (value ?? "").Contains(UiSearchText.Trim(), StringComparison.CurrentCultureIgnoreCase));
    partial void OnUiSearchTextChanged(string value)
    {
        if (IsDirectoryPage) _ = SearchDirectoryAsync();
        CollectionViewSource.GetDefaultView(AdminUsers).Refresh();
        CollectionViewSource.GetDefaultView(Citizens).Refresh();
        CollectionViewSource.GetDefaultView(Neighborhoods).Refresh();
        CollectionViewSource.GetDefaultView(UiDepartments).Refresh();
        ContentItemsView.Refresh(); AuditRowsView.Refresh();
        if (CurrentViewKind == "tasks")
        {
            TaskRequestsView.Refresh();
            BuildTaskColumns();
        }
    }
    public IReadOnlyList<OptionItem> ContentTypeOptions { get; } =
    [
        new("announcement", "Duyuru"), new("news", "Haber"), new("event", "Etkinlik"),
        new("emergency", "Acil Durum"), new("agriculture", "Tarım"), new("tourism", "Turizm"),
        new("pharmacy", "Nöbetçi Eczane"), new("streetAnimal", "Sokak Hayvanı"),
        new("adoption", "Sahiplendirme"), new("feedingPoint", "Mama Noktası"),
        new("assemblyArea", "Toplanma Alanı"), new("service", "Hizmet"), new("survey", "Anket")
    ];
    public IReadOnlyList<OptionItem> NotificationTargetOptions { get; } =
    [
        new("all", "Tüm Vatandaşlar"), new("neighborhood", "Mahalle"),
        new("staff", "Personel"), new("department", "Müdürlük"), new("mukhtar", "Muhtar"),
        new("agricultureSubscribers", "Tarım Aboneleri"), new("eventSubscribers", "Etkinlik Aboneleri")
    ];

    public IEnumerable<IGrouping<string, NavigationItem>> NavigationGroups => NavigationItems.Where(item => CanNavigate(item.Key)).GroupBy(item => item.Section);
    public IEnumerable<NavigationItem> QuickAccessItems => NavigationItems.Where(item =>
        new[] { "workspace-requests", "workspace-map", "workspace-tasks", "citizens", "neighborhoods", "workspace-inbox" }.Contains(item.Key) && CanNavigate(item.Key));
    [ObservableProperty] private string dashboardUpdatedLabel = "Henüz yenilenmedi";
    [RelayCommand] private void DismissUiError() => ErrorMessage = "";

    public bool HasPermission(string permission) => _user?.Permissions.Contains("*") == true || _user?.Permissions.Contains(permission) == true;
    private bool CanNavigate(string key)
    {
        if (_user is null) return false;
        if ((_user.MustChangePassword || _user.MfaEnrollmentRequired) && key is not ("profile" or "help")) return false;
        if (ModuleWorkspaces.ByKey(key) is { } group) return group.Tabs.Any(tab => CanNavigate(tab.Key));
        if (key == "role-policies") return _user.Role == "superAdmin";
        if (key == "search") return HasPermission("requests.read") || HasPermission("operations.read");
        if (key.StartsWith("op-", StringComparison.Ordinal)) return HasPermission("operations.read") && (_user.Role != "receptionist" || key == "op-application");
        var permission = key switch
        {
            "dashboard" => "dashboard.read", "requests" or "map" or "field-map" or "tasks" or "citizen-platform" => "requests.read",
            "personnel" => "staff.read", "departments" => "departments.read", "citizens" => "citizens.read",
            "neighborhoods" => "neighborhoods.read", "notifications" => "notifications.read", "emergency" => "emergencies.publish",
            "reports" => "reports.read", "audit" => "audit.read", "settings" => "settings.read", "files" => "files.read",
            "profile" or "help" or "municipality" or "inbox" => "", _ => "content.read"
        };
        return permission.Length == 0 || HasPermission(permission);
    }

    public void InitializeUi()
    {
        if (NavigationItems.Count > 0) return;
        AddNavigation("Genel", "dashboard", "Genel Bakış", "\uE80F");
        AddNavigation("Genel", "search", "Genel Arama", "\uE721");
        AddWorkspaceNavigation("workspace-requests");
        AddWorkspaceNavigation("workspace-map");
        AddWorkspaceNavigation("workspace-tasks");
        AddWorkspaceNavigation("workspace-inbox");
        AddWorkspaceNavigation("workspace-documents");
        AddNavigation("Yönetim", "departments", "Müdürlükler", "\uE716");
        AddNavigation("Yönetim", "municipality", "Belediye Bilgileri", "\uE80F");
        AddNavigation("Yönetim", "personnel", "Personeller", "\uE77B");
        AddNavigation("Yönetim", "citizens", "Vatandaşlar", "\uE13D");
        AddNavigation("Yönetim", "citizen-platform", "Dijital Vatandaş İşlemleri", "\uE787");
        AddNavigation("Yönetim", "neighborhoods", "Mahalleler ve Sokaklar", "\uE707");
        AddNavigation("İçerik", "announcements", "Duyurular", "\uE789");
        AddNavigation("İçerik", "news", "Haberler", "\uE8A5");
        AddNavigation("İçerik", "events", "Etkinlikler", "\uE787");
        AddWorkspaceNavigation("workspace-animals");
        AddWorkspaceNavigation("workspace-agriculture");
        AddWorkspaceNavigation("workspace-tourism");
        AddNavigation("Belediye Hizmetleri", "pharmacies", "Nöbetçi Eczaneler", "\uE95E");
        AddNavigation("Belediye Hizmetleri", "emergency", "Acil Durum", "\uE814");
        AddNavigation("Belediye Hizmetleri", "surveys", "Anketler", "\uE9D2");
        AddNavigation("Belediye Hizmetleri", "service-catalog", "Hizmet Kataloğu", "\uE8A5");
        AddNavigation("Sistem", "reports", "Raporlar", "\uE9D9");
        AddNavigation("Sistem", "files", "Dosyalar", "\uE8B7");
        AddNavigation("Sistem", "audit", "İşlem Kayıtları", "\uE81C");
        AddNavigation("Sistem", "settings", "Sistem Ayarları", "\uE713");
        AddNavigation("Sistem", "role-policies", "Rol ve Yetkiler", "\uE72E");
        SeedUiData();
        NavigateUi("dashboard");
    }

    private void AddNavigation(string section, string key, string label, string icon) =>
        NavigationItems.Add(new NavigationItem { Section = section, Key = key, Label = label, Icon = icon });

    private void SeedUiData() { /* Dashboard and modules start empty; only API data is displayed. */ }

    [RelayCommand]
    private void NavigateUi(string key)
    {
        if (_user is not null && !CanNavigate(key))
        { ToastMessage = "Bu ekran için yetkiniz bulunmuyor veya önce hesap güvenliğini tamamlamanız gerekiyor."; IsToastVisible = true; return; }
        var resolved = ResolveWorkspaceRoute(key);
        if (resolved is null) return;
        key = resolved;
        if (key != CurrentPageKey && IsContentEditorOpen)
        {
            if (MessageBox.Show("Kaydedilmemiş içerik düzenlemesi açık. Değişiklikleri bırakıp diğer bölüme geçmek istiyor musunuz?",
                "Kaydedilmemiş değişiklikler", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes) return;
            CancelContentEdit();
        }
        IsRequestDetailOpen = false;
        if (key == "role-policies") { _ = OpenRolePoliciesAsync(); return; }
        ShowLoadingState = ShowEmptyState = ShowErrorState = false;
        CurrentPageKey = key;
        UiSearchText = ""; ManagementMessage = "";
        CurrentViewKind = key switch
        {
            "dashboard" => "dashboard", "search" => "search", "requests" => "requests", "map" => "map", "field-map" => "field-map", "tasks" => "tasks",
            "departments" or "personnel" or "citizens" or "neighborhoods" => "management",
            "announcements" or "news" or "events" => "content",
            "notifications" => "notifications", "emergency" => "emergency", "inbox" => "inbox",
            "reports" => "reports", "audit" => "audit", "settings" => "settings",
            "profile" => "profile", "help" => "help", "municipality" => "municipality", _ => "services"
        };
        RefreshWorkspaceNavigation();
        if(key=="citizen-platform")CurrentViewKind="citizen-platform";
        var page = PageDefinitions.GetValueOrDefault(key,
            (Title: "Modül", Subtitle: "Belediye operasyonlarını yönetin.", Section: "Genel"));
        CurrentPageTitle = page.Title;
        CurrentPageSubtitle = page.Subtitle;
        Breadcrumb = $"{page.Section} / {page.Title}";
        if (key == "search")
        {
            CurrentPageTitle = "Genel Arama"; Breadcrumb = "Genel / Arama Sonuçları";
            CurrentPageSubtitle = "Vatandaş talepleri ve belediye işlem kayıtları";
            _ = LoadSearchDepartmentsAsync();
        }
        if (key == "inbox") { InboxPageNumber = 1; _ = RefreshInboxAsync(); }
        if(key=="citizen-platform"){CurrentPageTitle="Dijital Vatandaş İşlemleri";CurrentPageSubtitle="Randevu, katılım ve veri talepleri";_ = RefreshPlatformAsync();}
        if(key=="service-catalog"){CurrentPageTitle="Hizmet Kataloğu";CurrentPageSubtitle="Hizmet koşulları, gerekli belgeler ve çok dilli içerikler";Breadcrumb="Belediye Hizmetleri / Hizmet Kataloğu";}
        if (key.StartsWith("op-", StringComparison.Ordinal))
        {
            CurrentViewKind = "operations"; OperationKind = key[3..];
            CurrentPageTitle = OperationLabels.Kind(OperationKind);
            CurrentPageSubtitle = "Kayıtları, görevlendirmeleri ve sıralı onay süreçlerini yönetin.";
            Breadcrumb = "İş Akışı / " + CurrentPageTitle;
            OperationPageNumber = 1; OperationSearch = ""; OperationFilter = OperationStatuses[0]; SelectedOperation = null;
            OperationRecords.Clear(); OperationMetrics.Clear(); OperationAttachments.Clear();
            if (_user is not null) _ = RefreshOperationsAsync();
        }
        if (CurrentWorkspace is { } workspace)
            Breadcrumb = $"{workspace.Section} / {workspace.Label} / {workspace.Tabs.First(tab => tab.Key == key).Label}";
        SelectedModuleTab = "Tümü";
        SelectedContentStatus = ContentStatusOptions.First();
        if (key == "profile")
        {
            ProfileFirstName = _user?.FirstName ?? ProfileFirstName;
            ProfileLastName = _user?.LastName ?? ProfileLastName;
            ProfileEmail = _user?.Email ?? ProfileEmail;
            _ = LoadSecurityAsync();
        }
        if (key == "settings") _ = LoadSettingsAsync();
        if (key == "files") { CurrentViewKind = "files"; }
        if (CurrentViewKind == "content") _ = LoadContentAsync();
        if (CurrentViewKind == "services") _ = LoadContentAsync();
        if (CurrentViewKind == "requests") _ = LoadRequestsAsync();
        if (CurrentViewKind == "audit") _ = LoadAuditAsync();
        if (CurrentViewKind == "reports") _ = LoadReportAsync();
        if (CurrentViewKind == "management") _ = LoadManagementUiAsync();
        if (CurrentViewKind == "municipality") _ = LoadMunicipalityInfoAsync();
        if (CurrentViewKind == "tasks") _ = LoadTasksUiAsync();
        if (CurrentViewKind == "emergency") NotificationIsCritical = true;
    }

    private string? CurrentContentType => CurrentPageKey switch
    {
        "announcements" => "announcement", "news" => "news", "events" => "event",
        "animals" => "streetAnimal", "agriculture" => "agriculture", "tourism" => "tourism",
        "pharmacies" => "pharmacy", "surveys" => "survey", "files" or "service-catalog" => "service", _ => null
    };

    private int _contentLoadGeneration;
    [RelayCommand]
    private async Task LoadContentAsync()
    {
        ClearSurveyResults();
        var generation = ++_contentLoadGeneration;
        var page = CurrentPageKey;
        var userId = _user?.Id;
        bool IsCurrent() => generation == _contentLoadGeneration && page == CurrentPageKey && userId == _user?.Id;
        try
        {
            ShowLoadingState = true;
            ContentItems.Clear();
            var items = await _api.ContentAsync(CurrentContentType);
            if (!IsCurrent()) return;
            ContentItems.Clear();
            foreach (var item in items) ContentItems.Add(item);
            ShowEmptyState = items.Count == 0;
            ShowErrorState = false;
        }
        catch (Exception error)
        {
            if (!IsCurrent()) return;
            ShowErrorState = true;
            ToastMessage = error.Message;
        }
        finally { if (IsCurrent()) ShowLoadingState = false; }
    }

    [RelayCommand]
    private void NewContent()
    {
        SelectedContent = new ContentItemDto
        {
            Type = CurrentContentType ?? "announcement",
            Status = "draft",
            PublishAt = DateTime.Now,
        };
        IsContentEditorOpen = true;
    }

    [RelayCommand]
    private void EditContent(ContentItemDto item)
    {
        SelectedContent = new ContentItemDto
        {
            Id = item.Id, Type = item.Type, Title = item.Title, Summary = item.Summary,
            Body = item.Body, Category = item.Category, Status = item.Status,
            IsCritical = item.IsCritical, PublishAt = item.PublishAt, ExpiresAt = item.ExpiresAt,
            Source = item.Source,
            Details = (System.Text.Json.Nodes.JsonObject)item.Details.DeepClone(), StartAt = item.StartAt, EndAt = item.EndAt,
        };
        IsContentEditorOpen = true;
    }

    [RelayCommand] private void CancelContentEdit() { IsContentEditorOpen = false; SelectedContent = null; }
    [RelayCommand] private void EditContentDetails()
    {
        if(SelectedContent is null)return;
        new AkilliBayatAdmin.Views.ContentDetailsWindow(SelectedContent){Owner=Application.Current.MainWindow}.ShowDialog();
    }

    [RelayCommand]
    private async Task SaveContentAsync(string status)
    {
        if (SelectedContent is null || SelectedContent.Title.Trim().Length < 3)
        {
            ToastMessage = "İçerik başlığı en az 3 karakter olmalıdır.";
            IsToastVisible = true;
            return;
        }
        try
        {
            SelectedContent.Status = status;
            if (string.IsNullOrWhiteSpace(SelectedContent.Id))
                await _api.CreateContentAsync(SelectedContent);
            else
                await _api.UpdateContentAsync(SelectedContent);
            IsContentEditorOpen = false;
            ToastMessage = status == "published" ? "İçerik yayınlandı." : "Taslak kaydedildi.";
            IsToastVisible = true;
            await LoadContentAsync();
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task DeleteContentAsync(ContentItemDto item)
    {
        if (MessageBox.Show($"'{item.Title}' içeriği silinsin mi?", "Silme Onayı",
            MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteContentAsync(item.Id); await LoadContentAsync(); }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task SendNotificationAsync(string mode)
    {
        if (NotificationTitle.Trim().Length < 3 || NotificationMessage.Trim().Length < 3)
        { ToastMessage = "Başlık ve mesaj alanlarını doldurun."; IsToastVisible = true; return; }
        var critical = NotificationIsCritical || CurrentViewKind == "emergency";
        if (critical && MessageBox.Show("Bu kritik bildirim hedef kitleye gönderilecek. Onaylıyor musunuz?",
            "Kritik Bildirim Onayı", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try
        {
            var schedule = mode == "schedule" ? NotificationSchedule : DateTime.Now;
            await _api.CreateNotificationAsync(NotificationTitle.Trim(), NotificationMessage.Trim(),
                SelectedNotificationTarget.Key, critical, schedule, critical);
            NotificationTitle = NotificationMessage = "";
            ToastMessage = mode == "schedule" ? "Bildirim planlandı." : "Bildirim gönderim kuyruğuna alındı.";
            IsToastVisible = true;
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task LoadAuditAsync()
    {
        try
        {
            var items = await _api.AuditLogsAsync();
            UiAuditRows.Clear();
            foreach (var item in items) UiAuditRows.Add(new(
                item.Actor?.FullName ?? "Sistem", item.Actor?.RoleDisplay ?? "Sistem",
                item.Action, item.ResourceType, item.Action,
                item.CreatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm"), item.IpAddress, "Başarılı"));
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task LoadReportAsync()
    {
        try
        {
            var report = await _api.ReportSummaryAsync();
            ReportRequestTotal = report.RequestTotal.ToString("N0");
            ReportCitizenTotal = report.CitizenTotal.ToString("N0");
            ReportContentTotal = report.ContentTotal.ToString("N0");
            ReportStatusRows.Clear(); foreach (var row in report.ByStatus) ReportStatusRows.Add(row);
            ReportNeighborhoodRows.Clear(); foreach (var row in report.ByNeighborhood) ReportNeighborhoodRows.Add(row);
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task LoadManagementUiAsync()
    {
        try
        {
            if (IsDirectoryPage)
            {
                if (CurrentPageKey == "personnel" && _user?.Role == "superAdmin")
                {
                    var departmentItems = await _api.DepartmentsAsync();
                    Departments.Clear(); foreach (var department in departmentItems) Departments.Add(department);
                    RefreshManagedDepartmentChoices();
                    var neighborhoodItems = await _api.NeighborhoodsAsync();
                    Neighborhoods.Clear(); foreach (var neighborhood in neighborhoodItems) Neighborhoods.Add(neighborhood);
                }
                await LoadDirectoryPageAsync(); return;
            }
            if (CurrentPageKey == "departments")
            {
                var departments = await _api.DepartmentsAsync();
                Departments.Clear(); foreach (var department in departments) Departments.Add(department);
                UiDepartments.Clear();
                foreach (var department in departments)
                    UiDepartments.Add(new(department.Name, "Atanmadı", "\uE716", 0, 0, 0, "—"));
            }
            else if (CurrentPageKey == "personnel")
            {
                var departmentItems = await _api.DepartmentsAsync();
                Departments.Clear(); foreach (var department in departmentItems) Departments.Add(department);
                RefreshManagedDepartmentChoices();
                var neighborhoodItems = await _api.NeighborhoodsAsync();
                Neighborhoods.Clear(); foreach (var neighborhood in neighborhoodItems) Neighborhoods.Add(neighborhood);
                var people = _user?.Role == "superAdmin" ? await _api.AdminUsersAsync() : await _api.StaffAsync();
                AdminUsers.Clear(); foreach (var person in people) AdminUsers.Add(person);
                UiPeople.Clear();
                foreach (var person in people) UiPeople.Add(new(person.Initials, person.FullName,
                    person.DepartmentName, person.RoleDisplay, 0, 0, "—", person.IsActive ? "Aktif" : "Pasif"));
            }
            else if (CurrentPageKey == "citizens")
            {
                var citizens = await _api.CitizensAsync();
                Citizens.Clear(); foreach (var citizen in citizens) Citizens.Add(citizen);
                UiPeople.Clear();
                foreach (var citizen in citizens) UiPeople.Add(new(citizen.Initials, citizen.FullName,
                    citizen.Neighborhood, citizen.LastLoginAt?.ToLocalTime().ToString("dd.MM.yyyy") ?? "—",
                    0, 0, citizen.CreatedAt.ToLocalTime().ToString("dd.MM.yyyy"), citizen.IsActive ? "Aktif" : "Pasif"));
            }
            else if (CurrentPageKey == "neighborhoods")
            {
                var neighborhoods = await _api.NeighborhoodsAsync();
                Neighborhoods.Clear(); foreach (var neighborhood in neighborhoods) Neighborhoods.Add(neighborhood);
            }
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task LoadTasksUiAsync()
    {
        try
        {
            var requests = await _api.RequestsAsync();
            Requests.Clear(); foreach (var item in requests) Requests.Add(item);
            BuildTaskColumns();
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    private void BuildTaskColumns()
    {
            UiKanban.Clear();
            var definitions = new[]
            {
                ("Bekleyen", "Gold", new[] { "received", "underReview", "forwarded" }),
                ("Atandı", "Purple", new[] { "assigned" }),
                ("İşlemde", "Turquoise", new[] { "inProgress" }),
                ("Tamamlandı", "Success", new[] { "completed" }),
            };
            foreach (var definition in definitions)
            {
                var cards = Requests.Where(item => definition.Item3.Contains(item.Status) &&
                    MatchesSearch(item.Title, item.TrackingNumber, item.AssignedStaffName, item.Neighborhood, item.UrgencyDisplay))
                    .Select(item => new UiKanbanCard(item.Title, item.TrackingNumber,
                        item.AssignedStaffName, item.UrgencyDisplay, item.Neighborhood,
                        item.CreatedAt.ToLocalTime().ToString("dd MMM"))).ToList();
                UiKanban.Add(new(definition.Item1, definition.Item2, cards));
            }
    }

    [RelayCommand] private void ToggleSidebar() => IsSidebarCollapsed = !IsSidebarCollapsed;
    [RelayCommand] private void ToggleKanban() => IsKanbanView = !IsKanbanView;
    [RelayCommand]
    private async Task OpenRequestDetailAsync(MunicipalityRequestDto item)
    {
        try
        {
            SelectedRequest = await _api.RequestAsync(item.Id);
            RequestEditStatusOption = StatusUpdateOptions.FirstOrDefault(option => option.Key == SelectedRequest.Status)
                ?? StatusUpdateOptions.First();
            RequestUrgencyOption = UrgencyOptions.FirstOrDefault(option => option.Key == SelectedRequest.Urgency)
                ?? UrgencyOptions[1];
            var departments = await _api.DepartmentsAsync();
            Departments.Clear(); foreach (var department in departments) Departments.Add(department);
            RequestDepartment = Departments.FirstOrDefault(department => department.Id == SelectedRequest.Department?.Id);
            StaffUsers.Clear();
            if (_user?.Role != "mukhtar" && HasPermission("staff.read"))
            {
                var staff = await _api.StaffAsync();
                foreach (var person in staff) StaffUsers.Add(person);
            }
            RequestAssignedStaff = StaffUsers.FirstOrDefault(person => person.Id == SelectedRequest.AssignedStaff?.Id);
            RequestNote = RequestCitizenMessage = "";
            IsRequestDetailOpen = true;
            RequestAttachments.Clear(); await LoadRequestAttachmentsAsync();
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }
    [RelayCommand] private void CloseRequestDetail() => IsRequestDetailOpen = false;
    [RelayCommand] private void ToggleMapDrawer() => IsMapDrawerOpen = !IsMapDrawerOpen;

    [RelayCommand]
    private async Task LoadMapLocationsAsync()
    {
        try
        {
            var neighborhoods = await _api.NeighborhoodsAsync();
            Neighborhoods.Clear();
            foreach (var neighborhood in neighborhoods.Where(item => item.IsActive)) Neighborhoods.Add(neighborhood);
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    partial void OnSelectedNeighborhoodChanged(NeighborhoodDto? value)
    {
        if (value is null) return;
        NeighborhoodName = value.Name;
        NeighborhoodDistrict = value.District;
        NeighborhoodCity = value.City;
        StreetName = "";
    }

    partial void OnSelectedCitizenChanged(AdminUser? value)
    {
        if (value is null) return;
        CitizenFirstName = value.FirstName; CitizenLastName = value.LastName;
        CitizenNeighborhood = value.Neighborhood; CitizenIsActive = value.IsActive;
        _ = LoadCitizenDetailsAsync(value);
    }

    private async Task LoadCitizenDetailsAsync(AdminUser selected)
    {
        IsCitizenLoading = true;
        ManagementMessage = "Vatandaş bilgileri yükleniyor…";
        try
        {
            var detail = await _api.CitizenAsync(selected.Id);
            if (SelectedCitizen != selected) return;
            CitizenEmail = detail.Email ?? ""; CitizenPhone = detail.Phone ?? "";
            CitizenAddress = detail.Address ?? "";
            IsCitizenLoading = false;
            ManagementMessage = "Vatandaş bilgileri yüklendi. Düzenleyip Kaydet düğmesine basabilirsiniz.";
        }
        catch (Exception error) { if (SelectedCitizen == selected) ManagementMessage = error.Message; }
        finally { if (SelectedCitizen is null) IsCitizenLoading = false; }
    }

    [RelayCommand]
    private async Task SaveNeighborhoodAsync()
    {
        if (NeighborhoodName.Trim().Length < 2) { ToastMessage = "Mahalle adı en az iki karakter olmalıdır."; IsToastVisible = true; return; }
        try
        {
            if (SelectedNeighborhood is null)
                await _api.CreateNeighborhoodAsync(NeighborhoodName.Trim(), NeighborhoodDistrict.Trim(), NeighborhoodCity.Trim());
            else
                await _api.UpdateNeighborhoodAsync(SelectedNeighborhood.Id, NeighborhoodName.Trim(), NeighborhoodDistrict.Trim(), NeighborhoodCity.Trim(), SelectedNeighborhood.IsActive);
            NeighborhoodName = ""; NeighborhoodDistrict = "Bayat"; NeighborhoodCity = "Çorum"; SelectedNeighborhood = null;
            await LoadManagementUiAsync(); ToastMessage = "Mahalle kaydedildi."; IsToastVisible = true;
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task AddStreetAsync()
    {
        if (SelectedNeighborhood is null) { ToastMessage = "Önce bir mahalle seçin."; IsToastVisible = true; return; }
        if (StreetName.Trim().Length < 2) { ToastMessage = "Sokak adı en az iki karakter olmalıdır."; IsToastVisible = true; return; }
        try { await _api.AddStreetAsync(SelectedNeighborhood.Id, StreetName.Trim()); StreetName = ""; await LoadManagementUiAsync(); ToastMessage = "Sokak eklendi."; IsToastVisible = true; }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task DeleteStreetAsync(StreetDto? street)
    {
        if (SelectedNeighborhood is null || street is null) return;
        if (MessageBox.Show($"{street.Name} sokağı silinsin mi?", "Sokak Sil", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteStreetAsync(SelectedNeighborhood.Id, street.Id); await LoadManagementUiAsync(); ToastMessage = "Sokak silindi."; IsToastVisible = true; }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    [RelayCommand]
    private async Task DeleteNeighborhoodAsync()
    {
        if (SelectedNeighborhood is null) return;
        if (MessageBox.Show($"{SelectedNeighborhood.Name} mahallesi silinsin mi?", "Mahalle Sil", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteNeighborhoodAsync(SelectedNeighborhood.Id); SelectedNeighborhood = null; await LoadManagementUiAsync(); ToastMessage = "Mahalle silindi."; IsToastVisible = true; }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    private bool CanSaveCitizen() => !IsCitizenLoading;

    [RelayCommand(CanExecute = nameof(CanSaveCitizen))]
    private async Task SaveCitizenAsync()
    {
        if (CitizenFirstName.Trim().Length < 2 || CitizenLastName.Trim().Length < 2 || CitizenNeighborhood.Trim().Length < 2)
        { ManagementMessage = "Ad, soyad ve mahalle alanlarını doldurun (en az 2 karakter)."; return; }
        try
        {
            if (SelectedCitizen is null)
                await _api.CreateCitizenAsync(CitizenFirstName.Trim(), CitizenLastName.Trim(), CitizenEmail.Trim(), CitizenPhone.Trim(), CitizenNeighborhood.Trim(), CitizenAddress.Trim(), CitizenIsActive);
            else
                await _api.UpdateCitizenAsync(SelectedCitizen.Id, CitizenFirstName.Trim(), CitizenLastName.Trim(), CitizenEmail.Trim(), CitizenPhone.Trim(), CitizenNeighborhood.Trim(), CitizenAddress.Trim(), CitizenIsActive);
            ClearCitizenEditor(); await LoadManagementUiAsync(); ManagementMessage = "Vatandaş kaydı veritabanına kaydedildi.";
        }
        catch (Exception error) { ManagementMessage = error.Message; }
    }

    [RelayCommand] private void NewCitizen()
    {
        ClearCitizenEditor();
        ManagementMessage = "Yeni vatandaş için ad, soyad ve mahalle girin. Telefon ve e-posta isteğe bağlıdır.";
    }

    [RelayCommand]
    private async Task DeleteCitizenAsync()
    {
        if (SelectedCitizen is null) return;
        if (MessageBox.Show($"{SelectedCitizen.FullName} kaydı silinsin mi?", "Vatandaş Sil", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DeleteCitizenAsync(SelectedCitizen.Id); ClearCitizenEditor(); await LoadManagementUiAsync(); ToastMessage = "Vatandaş kaydı silindi."; IsToastVisible = true; }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }

    private void ClearCitizenEditor()
    {
        SelectedCitizen = null; CitizenFirstName = CitizenLastName = CitizenEmail = CitizenPhone = CitizenNeighborhood = CitizenAddress = "";
        CitizenIsActive = true; IsCitizenLoading = false;
    }

    [RelayCommand]
    private void ShowHelp(string topic)
    {
        var text = topic switch
        {
            "requests" => "Talepler ekranında takip no veya başlıkla arayın. Görüntüle ile kaydı açın. Yetkiniz varsa müdürlük ve personel seçerek kaydedin. Personel yalnız atanmış görevini başlatıp tamamlayabilir. İç not vatandaşa gösterilmez; Vatandaşa Mesaj alanı gösterilir.",
            "roles" => "Sistem yöneticisi hesapları ve rolleri yönetir. Müdür kendi birimine, personel atanmış göreve, muhtar kayıtlı mahallesine erişir. Başkan ve yardımcısı genel görünümü izler. Yetkiler sunucuda denetlenir. Görev alanınızı değiştirmek için sistem yöneticinize başvurun.",
            "updates" => "Güncelleme Ara ile GitHub sürümleri kontrol edilir. İndirme için SHA-256 ve güvenilir yayıncı imzası zorunludur. Yayıncı sertifikası veya imzalı kurulum yoksa güncelleme engellenir. Mevcut veritabanı kuruluma dahil edilmez.",
            _ => "Destek için kurumunuzun sistem yöneticisine hata mesajını, işlem saatini ve varsa istek kimliğini iletin. Parola, doğrulama/kurtarma kodu, oturum anahtarı veya vatandaşların kişisel bilgilerini paylaşmayın. Bu sürüm harici destek kaydı göndermez.",
        };
        MessageBox.Show(text, "Akıllı Bayat Kullanım Rehberi", MessageBoxButton.OK, MessageBoxImage.Information);
    }

    [RelayCommand]
    private async Task OpenTaskAsync(string trackingNumber)
    {
        NavigateUi("requests");
        await LoadRequestsAsync();
        var item = Requests.FirstOrDefault(row => row.TrackingNumber == trackingNumber);
        if (item is not null) await OpenRequestDetailAsync(item);
        else { ToastMessage = "Görev güncel liste kapsamında bulunamadı. Talepler ekranından arayın."; IsToastVisible = true; }
    }

    [RelayCommand]
    private void SetPreviewState(string state)
    {
        ShowLoadingState = state == "loading";
        ShowEmptyState = state == "empty";
        ShowErrorState = state == "error";
    }

    private static readonly Dictionary<string, (string Title, string Subtitle, string Section)> PageDefinitions = new()
    {
        ["dashboard"] = ("Genel Bakış", "Bayat Belediyesi hizmet ve operasyon özeti", "Genel"),
        ["inbox"] = ("Bildirimlerim", "Size gönderilen görev, onay ve birim bildirimleri", "Genel"),
        ["requests"] = ("Talepler", "Vatandaş başvurularını izleyin, filtreleyin ve yönetin", "Genel"),
        ["map"] = ("Akıllı Harita", "Talep ve operasyon yoğunluğunu konum bazında inceleyin", "Genel"),
        ["field-map"] = ("Saha Haritası", "Talepleri, yoğunluğu ve çalışma alanlarını harita üzerinde inceleyin", "Genel"),
        ["tasks"] = ("Görevler", "Saha görevlerini Kanban veya tablo görünümünde yönetin", "Genel"),
        ["departments"] = ("Müdürlükler", "Birim performansını ve iş yükünü karşılaştırın", "Yönetim"),
        ["municipality"] = ("Belediye Bilgileri", "Resmî web sitesi, iletişim ve kurumsal kaynaklar", "Yönetim"),
        ["personnel"] = ("Personeller", "Personel, rol ve görev durumlarını yönetin", "Yönetim"),
        ["citizens"] = ("Vatandaşlar", "KVKK uyumlu vatandaş ve başvuru özetleri", "Yönetim"),
        ["neighborhoods"] = ("Mahalleler ve Sokaklar", "Bayat'ın mahalle ve sokak kayıtlarını yönetin", "Yönetim"),
        ["announcements"] = ("Duyurular", "Belediye duyurularını hazırlayın ve yayınlayın", "İçerik"),
        ["news"] = ("Haberler", "Kurumsal haber içeriklerini yönetin", "İçerik"),
        ["events"] = ("Etkinlikler", "Etkinlik takvimi, kontenjan ve bildirimleri yönetin", "İçerik"),
        ["notifications"] = ("Bildirim Merkezi", "Hedefli bildirimleri oluşturun ve planlayın", "İçerik"),
        ["animals"] = ("Sokak Hayvanları", "İhbar, sahiplendirme ve mama noktalarını yönetin", "Belediye Hizmetleri"),
        ["agriculture"] = ("Tarım", "Üretici bilgileri, hava riskleri ve destekler", "Belediye Hizmetleri"),
        ["tourism"] = ("Turizm", "Bayat'ın ziyaret noktalarını ve içeriklerini yönetin", "Belediye Hizmetleri"),
        ["pharmacies"] = ("Nöbetçi Eczaneler", "Güncel nöbet listesi ve iletişim bilgileri", "Belediye Hizmetleri"),
        ["emergency"] = ("Acil Durum Merkezi", "Kritik olayları ve hedefli uyarıları yönetin", "Belediye Hizmetleri"),
        ["surveys"] = ("Anketler", "Katılım ve mahalle bazlı sonuçları analiz edin", "Belediye Hizmetleri"),
        ["reports"] = ("Raporlar", "Yönetim kararları için performans raporları", "Sistem"),
        ["files"] = ("Dosyalar", "Kurumsal belge ve ekleri düzenleyin", "Sistem"),
        ["audit"] = ("İşlem Kayıtları", "Sistem hareketlerini güvenli biçimde inceleyin", "Sistem"),
        ["settings"] = ("Sistem Ayarları", "Belediye, yetki, bildirim ve görünüm ayarları", "Sistem"),
        ["profile"] = ("Profilim", "Hesap ve güvenlik bilgilerinizi güncelleyin", "Hesap"),
        ["help"] = ("Yardım ve Kullanım", "Uygulama rehberi ve destek merkezi", "Hesap")
    };
}
