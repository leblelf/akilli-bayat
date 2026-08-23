using System.Collections.ObjectModel;
using System.Windows;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    [ObservableProperty] private string currentPageKey = "dashboard";
    [ObservableProperty] private string currentPageTitle = "Genel Bakış";
    [ObservableProperty] private string currentPageSubtitle = "Bayat Belediyesi hizmet ve operasyon özeti";
    [ObservableProperty] private string currentViewKind = "dashboard";
    [ObservableProperty] private string breadcrumb = "Genel / Dashboard";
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

    public IEnumerable<IGrouping<string, NavigationItem>> NavigationGroups => NavigationItems.GroupBy(item => item.Section);

    public void InitializeUi()
    {
        if (NavigationItems.Count > 0) return;
        AddNavigation("Genel", "dashboard", "Dashboard", "\uE80F");
        AddNavigation("Genel", "requests", "Talepler", "\uE8BD");
        AddNavigation("Genel", "map", "Harita", "\uE707");
        AddNavigation("Genel", "tasks", "Görevler", "\uE9D5");
        AddNavigation("Yönetim", "departments", "Müdürlükler", "\uE716");
        AddNavigation("Yönetim", "personnel", "Personeller", "\uE77B");
        AddNavigation("Yönetim", "citizens", "Vatandaşlar", "\uE13D");
        AddNavigation("İçerik", "announcements", "Duyurular", "\uE789");
        AddNavigation("İçerik", "news", "Haberler", "\uE8A5");
        AddNavigation("İçerik", "events", "Etkinlikler", "\uE787");
        AddNavigation("İçerik", "notifications", "Bildirimler", "\uE7F4");
        AddNavigation("Belediye Hizmetleri", "animals", "Sokak Hayvanları", "\uEA86");
        AddNavigation("Belediye Hizmetleri", "agriculture", "Tarım", "\uE2B1");
        AddNavigation("Belediye Hizmetleri", "tourism", "Turizm", "\uE81C");
        AddNavigation("Belediye Hizmetleri", "pharmacies", "Nöbetçi Eczaneler", "\uE95E");
        AddNavigation("Belediye Hizmetleri", "emergency", "Acil Durum", "\uE814");
        AddNavigation("Belediye Hizmetleri", "surveys", "Anketler", "\uE9D2");
        AddNavigation("Sistem", "reports", "Raporlar", "\uE9D9");
        AddNavigation("Sistem", "files", "Dosyalar", "\uE8B7");
        AddNavigation("Sistem", "audit", "Audit Log", "\uE81C");
        AddNavigation("Sistem", "settings", "Sistem Ayarları", "\uE713");
        SeedUiData();
        NavigateUi("dashboard");
    }

    private void AddNavigation(string section, string key, string label, string icon) =>
        NavigationItems.Add(new NavigationItem { Section = section, Key = key, Label = label, Icon = icon });

    private void SeedUiData()
    {
        UiKpis.Add(new("Bugün Gelen Talepler", "248", "↑ %12 geçen haftaya göre", "\uE8BD", "Primary"));
        UiKpis.Add(new("Bekleyen Talepler", "84", "↓ %6 önceki döneme göre", "\uE823", "Gold"));
        UiKpis.Add(new("İşlemde", "63", "↑ %8 ekip hareketliliği", "\uE9D5", "Turquoise"));
        UiKpis.Add(new("Tamamlanan", "1.284", "↑ %18 çözüm oranı", "\uE930", "Success"));
        UiKpis.Add(new("Kritik Talepler", "7", "3 kayıt bugün açıldı", "\uE814", "Danger"));
        UiKpis.Add(new("Ortalama Çözüm", "14,6 sa", "↓ 2,4 saat iyileşme", "\uE823", "Purple"));
        UiRequests.Add(new("BYT-2026-A7K92M", "Ayşe Demir", "Yol bozukluğu bildirimi", "Yol", "Cumhuriyet", "Fen İşleri", "Mehmet Kaya", "Kritik", "İşlemde", "16.08.2026 09:40"));
        UiRequests.Add(new("BYT-2026-B4P18K", "Mustafa Yıldız", "Su basıncı düşüklüğü", "Su", "Yeni Mahalle", "Su İşleri", "Selin Aras", "Yüksek", "İnceleniyor", "16.08.2026 09:12"));
        UiRequests.Add(new("BYT-2026-C9N51R", "Fatma Koç", "Konteyner doluluğu", "Temizlik", "Merkez", "Temizlik İşleri", "Ahmet Yılmaz", "Normal", "Personel Atandı", "16.08.2026 08:46"));
        UiRequests.Add(new("BYT-2026-D2T73L", "Hasan Öz", "Park aydınlatması", "Aydınlatma", "Yatukcu", "Fen İşleri", "Zeynep Şen", "Orta", "Başvuru Alındı", "15.08.2026 17:20"));
        UiRequests.Add(new("BYT-2026-E8M24S", "Emine Çelik", "Yaralı sokak hayvanı", "Hayvan", "Çamlıca", "Veteriner İşleri", "Can Aydın", "Kritik", "Tamamlandı", "15.08.2026 15:08"));

        UiActivities.Add(new("11:10", "İşlem başlatıldı", "Mehmet Kaya, BYT-2026-A7K92M talebinde çalışmaya başladı."));
        UiActivities.Add(new("10:42", "Yeni duyuru yayınlandı", "Su kesintisi bilgilendirmesi tüm vatandaşlara açıldı.", "Success"));
        UiActivities.Add(new("10:05", "Müdürlüğe aktarıldı", "Yeni talep Fen İşleri Müdürlüğüne yönlendirildi.", "Gold"));

        UiDepartments.Add(new("Fen İşleri Müdürlüğü", "Ali Çetin", "\uE716", 24, 38, 427, "18 sa"));
        UiDepartments.Add(new("Temizlik İşleri Müdürlüğü", "Merve Akın", "\uE74D", 31, 17, 612, "9 sa"));
        UiDepartments.Add(new("Su ve Kanalizasyon", "Osman Er", "\uE90A", 18, 22, 381, "12 sa"));
        UiDepartments.Add(new("Veteriner İşleri", "Elif Gür", "\uEA86", 9, 6, 144, "7 sa"));

        UiPeople.Add(new("MK", "Mehmet Kaya", "Fen İşleri", "Saha Personeli", 4, 128, "14 sa", "Görevde"));
        UiPeople.Add(new("SA", "Selin Aras", "Su İşleri", "Birim Sorumlusu", 3, 204, "9 sa", "Aktif"));
        UiPeople.Add(new("AÇ", "Ali Çetin", "Fen İşleri", "Müdür", 6, 322, "16 sa", "Aktif"));
        UiPeople.Add(new("ZŞ", "Zeynep Şen", "Fen İşleri", "Teknik Personel", 2, 97, "11 sa", "İzinli"));

        UiContentRows.Add(new("Planlı Su Kesintisi", "Hizmet", "16.08.2026", "17.08.2026", "1.248 görüntülenme", "Yayında"));
        UiContentRows.Add(new("Bayat Kültür ve Sanat Günleri", "Etkinlik", "18.08.2026", "22.08.2026", "684 görüntülenme", "Planlanmış"));
        UiContentRows.Add(new("Çevre Temizliği Çalışması", "Belediye", "12.08.2026", "—", "936 görüntülenme", "Taslak"));

        UiKanban.Add(new("Bekleyen", "Neutral", [new("Park sulama hattı", "BYT-2026-F12", "Atanmadı", "Normal", "Merkez", "18 Ağu")]));
        UiKanban.Add(new("Atandı", "Primary", [new("Kaldırım onarımı", "BYT-2026-A44", "Zeynep Şen", "Yüksek", "Cumhuriyet", "17 Ağu")]));
        UiKanban.Add(new("İşlemde", "Warning", [new("Yol bozukluğu", "BYT-2026-A7K92M", "Mehmet Kaya", "Kritik", "Cumhuriyet", "Bugün"), new("Su basıncı", "BYT-2026-B4P18K", "Selin Aras", "Yüksek", "Yeni Mahalle", "Bugün")]));
        UiKanban.Add(new("Kontrol", "Turquoise", [new("Çocuk parkı zemini", "BYT-2026-K73", "Ahmet Yılmaz", "Normal", "Yatukcu", "19 Ağu")]));
        UiKanban.Add(new("Tamamlandı", "Success", [new("Aydınlatma arızası", "BYT-2026-L18", "Zeynep Şen", "Orta", "Merkez", "15 Ağu")]));

        UiAuditRows.Add(new("Sistem Yöneticisi", "Süper Admin", "Güncelleme", "Talepler", "Talep durumu İşlemde yapıldı", "16.08.2026 11:10", "192.168.1.24", "Başarılı"));
        UiAuditRows.Add(new("Ali Çetin", "Müdür", "Atama", "Personeller", "Mehmet Kaya görevlendirildi", "16.08.2026 10:22", "192.168.1.31", "Başarılı"));
        UiAuditRows.Add(new("Merve Akın", "Müdür", "Yayın", "Duyurular", "Yeni duyuru yayınlandı", "16.08.2026 10:42", "192.168.1.28", "Başarılı"));
    }

    [RelayCommand]
    private void NavigateUi(string key)
    {
        IsRequestDetailOpen = false;
        ShowLoadingState = ShowEmptyState = ShowErrorState = false;
        CurrentPageKey = key;
        CurrentViewKind = key switch
        {
            "dashboard" => "dashboard", "requests" => "requests", "map" => "map", "tasks" => "tasks",
            "departments" or "personnel" or "citizens" => "management",
            "announcements" or "news" or "events" => "content",
            "notifications" => "notifications", "emergency" => "emergency",
            "reports" => "reports", "audit" => "audit", "settings" => "settings",
            "profile" => "profile", "help" => "help", _ => "services"
        };
        foreach (var item in NavigationItems) item.IsActive = item.Key == key;
        var page = PageDefinitions.GetValueOrDefault(key,
            (Title: "Modül", Subtitle: "Belediye operasyonlarını yönetin.", Section: "Genel"));
        CurrentPageTitle = page.Title;
        CurrentPageSubtitle = page.Subtitle;
        Breadcrumb = $"{page.Section} / {page.Title}";
        SelectedModuleTab = "Tümü";
        if (key == "profile")
        {
            ProfileFirstName = _user?.FirstName ?? ProfileFirstName;
            ProfileLastName = _user?.LastName ?? ProfileLastName;
            ProfileEmail = _user?.Email ?? ProfileEmail;
        }
        if (CurrentViewKind == "content") _ = LoadContentAsync();
        if (CurrentViewKind == "services") _ = LoadContentAsync();
        if (CurrentViewKind == "requests") _ = LoadRequestsAsync();
        if (CurrentViewKind == "audit") _ = LoadAuditAsync();
        if (CurrentViewKind == "reports") _ = LoadReportAsync();
        if (CurrentViewKind == "management") _ = LoadManagementUiAsync();
        if (CurrentViewKind == "tasks") _ = LoadTasksUiAsync();
        if (CurrentViewKind == "emergency") NotificationIsCritical = true;
    }

    private string? CurrentContentType => CurrentPageKey switch
    {
        "announcements" => "announcement", "news" => "news", "events" => "event",
        "animals" => "streetAnimal", "agriculture" => "agriculture", "tourism" => "tourism",
        "pharmacies" => "pharmacy", "surveys" => "survey", "files" => "service", _ => null
    };

    [RelayCommand]
    private async Task LoadContentAsync()
    {
        try
        {
            ShowLoadingState = true;
            var items = await _api.ContentAsync(CurrentContentType);
            ContentItems.Clear();
            foreach (var item in items) ContentItems.Add(item);
            ShowEmptyState = items.Count == 0;
            ShowErrorState = false;
        }
        catch (Exception error)
        {
            ShowErrorState = true;
            ToastMessage = error.Message;
        }
        finally { ShowLoadingState = false; }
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
        };
        IsContentEditorOpen = true;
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
            if (CurrentPageKey == "departments")
            {
                var departments = await _api.DepartmentsAsync();
                UiDepartments.Clear();
                foreach (var department in departments)
                    UiDepartments.Add(new(department.Name, "Atanmadı", "\uE716", 0, 0, 0, "—"));
            }
            else if (CurrentPageKey == "personnel")
            {
                var departmentItems = await _api.DepartmentsAsync();
                Departments.Clear(); foreach (var department in departmentItems) Departments.Add(department);
                var people = _user?.Role == "superAdmin" ? await _api.AdminUsersAsync() : await _api.StaffAsync();
                AdminUsers.Clear(); foreach (var person in people) AdminUsers.Add(person);
                UiPeople.Clear();
                foreach (var person in people) UiPeople.Add(new(person.Initials, person.FullName,
                    person.DepartmentName, person.RoleDisplay, 0, 0, "—", person.IsActive ? "Aktif" : "Pasif"));
            }
            else if (CurrentPageKey == "citizens")
            {
                var citizens = await _api.CitizensAsync();
                UiPeople.Clear();
                foreach (var citizen in citizens) UiPeople.Add(new(citizen.Initials, citizen.FullName,
                    citizen.Neighborhood, citizen.LastLoginAt?.ToLocalTime().ToString("dd.MM.yyyy") ?? "—",
                    0, 0, citizen.CreatedAt.ToLocalTime().ToString("dd.MM.yyyy"), citizen.IsActive ? "Aktif" : "Pasif"));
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
                var cards = requests.Where(item => definition.Item3.Contains(item.Status))
                    .Select(item => new UiKanbanCard(item.Title, item.TrackingNumber,
                        item.AssignedStaffName, item.UrgencyDisplay, item.Neighborhood,
                        item.CreatedAt.ToLocalTime().ToString("dd MMM"))).ToList();
                UiKanban.Add(new(definition.Item1, definition.Item2, cards));
            }
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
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
            var staff = await _api.StaffAsync();
            StaffUsers.Clear(); foreach (var person in staff) StaffUsers.Add(person);
            RequestAssignedStaff = StaffUsers.FirstOrDefault(person => person.Id == SelectedRequest.AssignedStaff?.Id);
            RequestNote = RequestCitizenMessage = "";
            IsRequestDetailOpen = true;
        }
        catch (Exception error) { ToastMessage = error.Message; IsToastVisible = true; }
    }
    [RelayCommand] private void CloseRequestDetail() => IsRequestDetailOpen = false;
    [RelayCommand] private void ToggleMapDrawer() => IsMapDrawerOpen = !IsMapDrawerOpen;

    [RelayCommand]
    private async Task DemoAction(string action)
    {
        ToastMessage = action;
        IsToastVisible = true;
        await Task.Delay(2400);
        IsToastVisible = false;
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
        ["requests"] = ("Talepler", "Vatandaş başvurularını izleyin, filtreleyin ve yönetin", "Genel"),
        ["map"] = ("Akıllı Harita", "Talep ve operasyon yoğunluğunu konum bazında inceleyin", "Genel"),
        ["tasks"] = ("Görevler", "Saha görevlerini Kanban veya tablo görünümünde yönetin", "Genel"),
        ["departments"] = ("Müdürlükler", "Birim performansını ve iş yükünü karşılaştırın", "Yönetim"),
        ["personnel"] = ("Personeller", "Personel, rol ve görev durumlarını yönetin", "Yönetim"),
        ["citizens"] = ("Vatandaşlar", "KVKK uyumlu vatandaş ve başvuru özetleri", "Yönetim"),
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
        ["audit"] = ("Audit Log", "Sistem hareketlerini güvenli biçimde inceleyin", "Sistem"),
        ["settings"] = ("Sistem Ayarları", "Belediye, yetki, bildirim ve görünüm ayarları", "Sistem"),
        ["profile"] = ("Profilim", "Hesap ve güvenlik bilgilerinizi güncelleyin", "Hesap"),
        ["help"] = ("Yardım ve Kullanım", "Uygulama rehberi ve destek merkezi", "Hesap")
    };
}
