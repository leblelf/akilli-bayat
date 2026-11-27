using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel : ObservableObject, IDisposable
{
    private readonly ApiClient _api = new();
    private readonly UpdateService _updates = new();
    private AdminUser? _user;
    private UpdateInfo? _availableUpdate;
    public TransientNotice ThemeNotice { get; } = new();

    [ObservableProperty] private string identifier = "";
    [ObservableProperty] private string errorMessage = "";
    [ObservableProperty] private string loginButtonText = "Giriş Yap";
    [ObservableProperty] private bool rememberMe = true;
    [ObservableProperty] private bool isLoggedIn;
    [ObservableProperty] private bool showOverview = true;
    [ObservableProperty] private bool showUsers;
    [ObservableProperty] private bool showDepartments;
    [ObservableProperty] private bool showExtras;
    [ObservableProperty] private bool showProfile;
    [ObservableProperty] private string sectionTitle = "Duyurular";
    [ObservableProperty] private string sectionSubtitle = "Belediye içeriklerini merkezi olarak yönetin.";
    [ObservableProperty] private string newRecordTitle = "";
    [ObservableProperty] private string newRecordDetail = "";
    [ObservableProperty] private string? selectedGenericItem;
    [ObservableProperty] private string updateStatus = "Güncellemeleri denetle";
    [ObservableProperty] private string updateReleaseNotes = "";
    [ObservableProperty] private double updateProgress;
    [ObservableProperty] private bool updateAvailable;
    [ObservableProperty] private bool isUpdating;
    [ObservableProperty] private bool isEditorOpen;
    [ObservableProperty] private string editorTitle = "Yeni Kayıt";
    [ObservableProperty] private string primaryFieldLabel = "Başlık";
    [ObservableProperty] private string detailFieldLabel = "Açıklama";
    [ObservableProperty] private int activeStaff;
    [ObservableProperty] private string searchText = "";
    [ObservableProperty] private OptionItem selectedStatusOption =
        new("", "Tüm Durumlar");
    [ObservableProperty] private MunicipalityRequestDto? selectedRequest;
    [ObservableProperty] private OptionItem requestEditStatusOption =
        new("underReview", "İnceleniyor");
    [ObservableProperty] private string requestNote = "";
    [ObservableProperty] private string requestCitizenMessage = "";
    [ObservableProperty] private OptionItem requestUrgencyOption = new("medium", "Normal");
    [ObservableProperty] private AdminUser? requestAssignedStaff;
    [ObservableProperty] private DepartmentDto? requestDepartment;
    [ObservableProperty] private AdminUser? selectedAdminUser;
    [ObservableProperty] private DepartmentDto? selectedDepartment;
    [ObservableProperty] private AdminUser? selectedCitizen;
    [ObservableProperty] private NeighborhoodDto? selectedNeighborhood;
    [ObservableProperty] private OptionItem selectedRoleOption =
        new("staff", "Personel");
    [ObservableProperty] private string newFirstName = "";
    [ObservableProperty] private string newLastName = "";
    [ObservableProperty] private string newEmail = "";
    [ObservableProperty] private string newPassword = "";
    [ObservableProperty] private string newDepartmentName = "";
    [ObservableProperty] private string newDepartmentCode = "";
    [ObservableProperty] private string personNeighborhood = "";
    [ObservableProperty] private string neighborhoodName = "";
    [ObservableProperty] private string neighborhoodDistrict = "Bayat";
    [ObservableProperty] private string neighborhoodCity = "Çorum";
    [ObservableProperty] private string streetName = "";
    [ObservableProperty] private string citizenFirstName = "";
    [ObservableProperty] private string citizenLastName = "";
    [ObservableProperty] private string citizenEmail = "";
    [ObservableProperty] private string citizenPhone = "";
    [ObservableProperty] private string citizenNeighborhood = "";
    [ObservableProperty] private string citizenAddress = "";
    [ObservableProperty] private string managementMessage = "";
    [ObservableProperty] private bool personIsActive = true;
    [ObservableProperty] private bool citizenIsActive = true;
    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(SaveCitizenCommand))]
    private bool isCitizenLoading;
    [ObservableProperty] private string profileFirstName = "";
    [ObservableProperty] private string profileLastName = "";
    [ObservableProperty] private string profileEmail = "";
    [ObservableProperty] private string currentPassword = "";
    [ObservableProperty] private string newProfilePassword = "";
    [ObservableProperty] private string confirmProfilePassword = "";
    [ObservableProperty] private bool isLightTheme = ThemeService.IsLight;

    public ObservableCollection<MetricCard> MetricCards { get; } = [];
    public ObservableCollection<MetricCard> StatusRows { get; } = [];
    public ObservableCollection<MetricCard> CategoryRows { get; } = [];
    public ObservableCollection<MunicipalityRequestDto> Requests { get; } = [];
    public ObservableCollection<AdminUser> AdminUsers { get; } = [];
    public ObservableCollection<DepartmentDto> Departments { get; } = [];
    public ObservableCollection<NeighborhoodDto> Neighborhoods { get; } = [];
    public ObservableCollection<AdminUser> Citizens { get; } = [];
    public ObservableCollection<AdminUser> StaffUsers { get; } = [];
    public IReadOnlyList<OptionItem> AdminRoleOptions { get; } =
    [
        new("superAdmin", "Süper Yönetici"), new("president", "Belediye Başkanı"),
        new("vicePresident", "Başkan Yardımcısı"), new("manager", "Müdür"),
        new("staff", "Personel"), new("mukhtar", "Muhtar"), new("receptionist", "Danışma Personeli"), new("registry", "Evrak Kayıt Personeli"), new("readOnly", "Salt Okunur"), new("auditor", "Denetçi")
    ];
    public IReadOnlyList<OptionItem> StatusOptions { get; } =
    [
        new("", "Tüm Durumlar"), new("received", "Alındı"),
        new("underReview", "İnceleniyor"),
        new("forwarded", "Müdürlüğe Yönlendirildi"),
        new("assigned", "Personel Atandı"),
        new("inProgress", "İşlem Devam Ediyor"),
        new("needsInfo", "Ek Bilgi Bekleniyor"),
        new("resolved", "Çözüm Sağlandı"),
        new("completed", "Tamamlandı"), new("rejected", "Reddedildi"),
        new("cancelled", "İptal Edildi")
    ];
    public IEnumerable<OptionItem> StatusUpdateOptions => StatusOptions.Skip(1);
    public IReadOnlyList<OptionItem> UrgencyOptions { get; } =
    [
        new("low", "Düşük"), new("medium", "Normal"),
        new("high", "Yüksek"), new("critical", "Kritik")
    ];

    public Visibility LoginVisibility => IsLoggedIn ? Visibility.Collapsed : Visibility.Visible;
    public Visibility DashboardVisibility => IsLoggedIn ? Visibility.Visible : Visibility.Collapsed;
    public Visibility OverviewVisibility => ShowOverview && !ShowUsers && !ShowDepartments && !ShowExtras && !ShowProfile ? Visibility.Visible : Visibility.Collapsed;
    public Visibility RequestsVisibility => !ShowOverview && !ShowUsers && !ShowDepartments && !ShowExtras && !ShowProfile ? Visibility.Visible : Visibility.Collapsed;
    public Visibility UsersVisibility => ShowUsers ? Visibility.Visible : Visibility.Collapsed;
    public Visibility DepartmentsVisibility => ShowDepartments ? Visibility.Visible : Visibility.Collapsed;
    public Visibility ExtrasVisibility => ShowExtras ? Visibility.Visible : Visibility.Collapsed;
    public Visibility ProfileVisibility => ShowProfile ? Visibility.Visible : Visibility.Collapsed;
    public Visibility EditorVisibility => IsEditorOpen ? Visibility.Visible : Visibility.Collapsed;
    public Visibility SuperAdminMenuVisibility => _user?.Role == "superAdmin" ? Visibility.Visible : Visibility.Collapsed;
    public Visibility ManagerMenuVisibility => _user?.Role is "superAdmin" or "manager" ? Visibility.Visible : Visibility.Collapsed;
    public Visibility ReportsMenuVisibility => _user?.Role is "superAdmin" or "president" or "vicePresident" or "manager" ? Visibility.Visible : Visibility.Collapsed;
    public string UserDisplayName => _user is null ? "" : $"{_user.FirstName} {_user.LastName}";
    public string RoleLabel => RoleLabels.GetValueOrDefault(_user?.Role ?? "", _user?.Role ?? "");
    public string ThemeButtonText => IsLightTheme ? "Koyu Moda Geç" : "Açık Moda Geç";
    public bool IsServerConfigured
    {
        get { try { ClientSecurityPolicy.ValidateApiAddress(ClientSecurityPolicy.ConfiguredApiAddress); return true; } catch (InvalidOperationException) { return false; } }
    }
    public bool CanAssignRequests => _user?.Role is "superAdmin" or "president" or "vicePresident" or "manager";
    public bool CanUpdateRequests => CanAssignRequests || _user?.Role == "staff";

    private static readonly Dictionary<string, string> RoleLabels = new()
    {
        ["superAdmin"] = "Süper Admin", ["president"] = "Belediye Başkanı",
        ["vicePresident"] = "Başkan Yardımcısı", ["manager"] = "Müdür",
        ["staff"] = "Personel", ["mukhtar"] = "Muhtar",
        ["receptionist"] = "Danışma Personeli", ["registry"] = "Evrak Kayıt Personeli", ["readOnly"] = "Salt Okunur", ["auditor"] = "Denetçi",
    };
    private static readonly Dictionary<string, string> StatusLabels = new()
    {
        ["received"] = "Alındı", ["underReview"] = "İnceleniyor",
        ["forwarded"] = "Yönlendirildi", ["assigned"] = "Personel atandı",
        ["inProgress"] = "İşlemde", ["completed"] = "Tamamlandı",
        ["rejected"] = "Reddedildi", ["cancelled"] = "İptal edildi",
    };
    private static readonly Dictionary<string, string> CategoryLabels = new()
    {
        ["waterFault"] = "Su arızası", ["sewage"] = "Kanalizasyon",
        ["roadDamage"] = "Yol bozukluğu", ["sidewalkIssue"] = "Kaldırım",
        ["garbageNotCollected"] = "Çöp", ["streetlightFault"] = "Aydınlatma",
        ["parks"] = "Park ve bahçeler", ["signage"] = "Tabela",
        ["strayAnimal"] = "Sahipsiz hayvan", ["injuredAnimal"] = "Yaralı hayvan",
        ["snowRemoval"] = "Karla mücadele", ["cleaning"] = "Temizlik",
        ["other"] = "Diğer",
    };

    partial void OnIsLoggedInChanged(bool value)
    {
        OnPropertyChanged(nameof(LoginVisibility));
        OnPropertyChanged(nameof(DashboardVisibility));
    }
    partial void OnShowOverviewChanged(bool value)
    {
        OnPropertyChanged(nameof(OverviewVisibility));
        OnPropertyChanged(nameof(RequestsVisibility));
        OnPropertyChanged(nameof(UsersVisibility));
        OnPropertyChanged(nameof(DepartmentsVisibility));
        OnPropertyChanged(nameof(ExtrasVisibility));
    }
    partial void OnShowUsersChanged(bool value)
    {
        OnPropertyChanged(nameof(OverviewVisibility)); OnPropertyChanged(nameof(RequestsVisibility));
        OnPropertyChanged(nameof(UsersVisibility)); OnPropertyChanged(nameof(DepartmentsVisibility));
        OnPropertyChanged(nameof(ExtrasVisibility));
    }
    partial void OnShowDepartmentsChanged(bool value)
    {
        OnPropertyChanged(nameof(OverviewVisibility)); OnPropertyChanged(nameof(RequestsVisibility));
        OnPropertyChanged(nameof(UsersVisibility)); OnPropertyChanged(nameof(DepartmentsVisibility));
        OnPropertyChanged(nameof(ExtrasVisibility));
    }
    partial void OnShowExtrasChanged(bool value)
    {
        OnPropertyChanged(nameof(OverviewVisibility)); OnPropertyChanged(nameof(RequestsVisibility));
        OnPropertyChanged(nameof(UsersVisibility)); OnPropertyChanged(nameof(DepartmentsVisibility));
        OnPropertyChanged(nameof(ExtrasVisibility));
        OnPropertyChanged(nameof(ProfileVisibility));
    }
    partial void OnShowProfileChanged(bool value)
    {
        OnPropertyChanged(nameof(OverviewVisibility)); OnPropertyChanged(nameof(RequestsVisibility));
        OnPropertyChanged(nameof(UsersVisibility)); OnPropertyChanged(nameof(DepartmentsVisibility));
        OnPropertyChanged(nameof(ExtrasVisibility)); OnPropertyChanged(nameof(ProfileVisibility));
    }
    partial void OnIsLightThemeChanged(bool value) => OnPropertyChanged(nameof(ThemeButtonText));
    partial void OnErrorMessageChanged(string value)
    {
        if (IsLoggedIn && !string.IsNullOrWhiteSpace(value)) { ToastMessage = value; IsToastVisible = true; }
        if (IsLoggedIn && CurrentViewKind == "management" && !string.IsNullOrWhiteSpace(value))
            ManagementMessage = value;
    }
    partial void OnIsEditorOpenChanged(bool value) =>
        OnPropertyChanged(nameof(EditorVisibility));
    partial void OnSelectedAdminUserChanged(AdminUser? value)
    {
        if (value is null) return;
        NewFirstName = value.FirstName; NewLastName = value.LastName;
        NewEmail = value.Email; NewPassword = ""; PersonIsActive = value.IsActive;
        PersonNeighborhood = value.Neighborhood;
        ManagementMessage = "Seçilen personelin bilgilerini düzenleyip Değişiklikleri Kaydet düğmesine basın.";
        SelectedRoleOption = AdminRoleOptions.First(
            option => option.Key == value.Role);
        SelectedDepartment = Departments.FirstOrDefault(
            department => department.Id == value.Department?.Id);
        RefreshManagedDepartmentChoices();
    }

    public async Task LoginAsync(string password)
    {
        if (string.IsNullOrWhiteSpace(Identifier) || string.IsNullOrWhiteSpace(password))
        { ErrorMessage = "E-posta/telefon ve şifre zorunludur."; return; }
        try
        {
            ErrorMessage = "";
            LoginButtonText = "Giriş yapılıyor…";
            var result = await _api.BeginLoginAsync(Identifier.Trim(), password, RememberMe);
            if (result.MfaRequired)
            {
                _mfaChallenge = result.ChallengeToken;
                IsMfaChallengePending = true;
                ErrorMessage = "Doğrulayıcı uygulamanızdaki kodu veya bir kurtarma kodunu girin.";
                return;
            }
            await FinishLoginAsync(result.User);
        }
        catch (Exception error) { ErrorMessage = error.Message; }
        finally { LoginButtonText = "Giriş Yap"; }
    }

    public async Task InitializeAsync()
    {
        if (!_api.HasSavedSession) return;
        try
        {
            LoginButtonText = "Oturum açılıyor…";
            _user = await _api.RestoreSessionAsync();
            RememberMe = true;
            await FinishLoginAsync(_user);
        }
        catch (HttpRequestException)
        {
            ErrorMessage = "Giriş servisine şu anda ulaşılamıyor. Kayıtlı oturumunuz korundu; yeniden deneyin.";
        }
        catch (TaskCanceledException)
        {
            ErrorMessage = "Giriş servisi zaman aşımına uğradı. Kayıtlı oturumunuz korundu; yeniden deneyin.";
        }
        catch
        {
            _api.ForgetLocalSession();
            ErrorMessage = "Kayıtlı oturumun süresi doldu. Lütfen tekrar giriş yapın.";
        }
        finally { LoginButtonText = "Giriş Yap"; }
    }

    [RelayCommand]
    private async Task LoadDashboardAsync()
    {
        try
        {
            var data = await _api.DashboardAsync();
            ActiveStaff = data.ActiveStaff;
            MetricCards.Clear();
            MetricCards.Add(new("Toplam talep", data.Total));
            foreach (var row in data.ByStatus.Take(7))
                MetricCards.Add(new(StatusLabels.GetValueOrDefault(row.Key, row.Key), row.Count));
            StatusRows.Clear();
            foreach (var row in data.ByStatus)
                StatusRows.Add(new(StatusLabels.GetValueOrDefault(row.Key, row.Key), row.Count));
            CategoryRows.Clear();
            foreach (var row in data.ByCategory)
                CategoryRows.Add(new(CategoryLabels.GetValueOrDefault(row.Key, row.Key), row.Count));
            var counts = data.ByStatus.ToDictionary(row => row.Key, row => row.Count);
            int Count(params string[] keys) => keys.Sum(key => counts.GetValueOrDefault(key));
            UiKpis.Clear();
            UiKpis.Add(new("Toplam Talep", data.Total.ToString("N0"), "Tüm kayıtlı başvurular", "\uE8BD", "Primary"));
            UiKpis.Add(new("Bekleyen Talepler", Count("received", "underReview", "forwarded").ToString("N0"), "İnceleme ve yönlendirme bekliyor", "\uE823", "Gold"));
            UiKpis.Add(new("İşlemde", Count("assigned", "inProgress").ToString("N0"), "Saha ekiplerinde", "\uE9D5", "Turquoise"));
            UiKpis.Add(new("Tamamlanan", Count("completed").ToString("N0"), "Çözüme ulaştırılan", "\uE930", "Success"));
            UiKpis.Add(new("Reddedilen / İptal", Count("rejected", "cancelled").ToString("N0"), "Kapanan diğer kayıtlar", "\uE814", "Danger"));
            UiKpis.Add(new("Aktif Personel", data.ActiveStaff.ToString("N0"), "Görev alabilir personel", "\uE77B", "Purple"));
            DashboardNeighborhoodRows.Clear(); foreach (var row in data.ByNeighborhood) DashboardNeighborhoodRows.Add(row);
            DashboardTrendRows.Clear(); foreach (var row in data.Trend) DashboardTrendRows.Add(row);
            DashboardTrendPoints.Clear();
            var max = Math.Max(1, data.Trend.Select(row => row.Count).DefaultIfEmpty(1).Max());
            for (var index = 0; index < data.Trend.Count; index++)
                DashboardTrendPoints.Add(new System.Windows.Point(index * 624d / Math.Max(1, data.Trend.Count - 1), 200 - data.Trend[index].Count * 190d / max));
            UiRequests.Clear(); foreach (var row in data.RecentRequests) UiRequests.Add(new(row.TrackingNumber, row.CitizenName,
                row.Title, row.CategoryDisplay, row.Neighborhood, row.DepartmentName, row.AssignedStaffName,
                row.UrgencyDisplay, row.StatusDisplay, row.CreatedDisplay));
            UiActivities.Clear(); foreach (var row in data.RecentActivities) UiActivities.Add(new(row.Time, row.Title, row.Detail));
            CriticalRequestCount = data.Critical;
            AverageResolution = data.AverageResolutionHours?.ToString("N1") + (data.AverageResolutionHours.HasValue ? " saat" : "Veri yok");
            ShowErrorState = false;
            DashboardUpdatedLabel = "Son yenileme · " + DateTime.Now.ToString("dd MMMM, HH:mm", System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
        }
        catch (Exception error) { ErrorMessage = error.Message; ShowErrorState = true; }
    }

    [RelayCommand]
    private async Task LoadRequestsAsync()
    {
        try
        {
            var items = await _api.RequestsAsync(SelectedStatusOption.Key);
            Requests.Clear();
            foreach (var item in items.Where(item =>
                string.IsNullOrWhiteSpace(SearchText) ||
                item.TrackingNumber.Contains(SearchText, StringComparison.OrdinalIgnoreCase) ||
                item.Title.Contains(SearchText, StringComparison.CurrentCultureIgnoreCase)))
                Requests.Add(item);
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }

    [RelayCommand] private void ShowDashboard()
    { ShowProfile = false; ShowExtras = false; ShowUsers = false; ShowDepartments = false; ShowOverview = true; }
    [RelayCommand] private async Task ShowRequests()
    { ShowProfile = false; ShowExtras = false; ShowUsers = false; ShowDepartments = false; ShowOverview = false; await LoadRequestsAsync(); }

    [RelayCommand]
    private async Task SaveRequestStatusAsync()
    {
        if (SelectedRequest is null)
        { ErrorMessage = "Önce güncellenecek talebi seçin."; return; }
        try
        {
            SelectedRequest = _user?.Role == "staff"
                ? await _api.UpdateStaffRequestAsync(SelectedRequest.Id, RequestEditStatusOption.Key, RequestNote, RequestCitizenMessage)
                : await _api.UpdateRequestAsync(
                SelectedRequest.Id, RequestEditStatusOption.Key, RequestUrgencyOption.Key,
                RequestDepartment?.Id, RequestAssignedStaff?.Id, RequestNote, RequestCitizenMessage);
            RequestNote = RequestCitizenMessage = "";
            ErrorMessage = "Talep, atama ve durum bilgileri başarıyla kaydedildi.";
            await LoadRequestsAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }

    [RelayCommand]
    private async Task DeleteRequestAsync()
    {
        if (SelectedRequest is null)
        { ErrorMessage = "Önce silinecek talebi seçin."; return; }
        try
        {
            await _api.DeleteRequestAsync(SelectedRequest.Id);
            ErrorMessage = "Talep silindi.";
            SelectedRequest = null;
            await LoadRequestsAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    [RelayCommand] private async Task ShowUserManagement()
    {
        ShowProfile = false; ShowExtras = false; ShowOverview = false; ShowDepartments = false; ShowUsers = true;
        await LoadAdminDataAsync();
    }
    [RelayCommand] private async Task ShowDepartmentManagement()
    {
        ShowProfile = false; ShowExtras = false; ShowOverview = false; ShowUsers = false; ShowDepartments = true;
        await LoadAdminDataAsync();
    }
    [RelayCommand] private async Task LoadAdminDataAsync()
    {
        try
        {
            var departments = await _api.DepartmentsAsync();
            Departments.Clear(); foreach (var item in departments) Departments.Add(item);
            RefreshManagedDepartmentChoices();
            if (_user?.Role == "superAdmin")
            {
                var users = await _api.AdminUsersAsync();
                AdminUsers.Clear(); foreach (var item in users) AdminUsers.Add(item);
            }
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    [RelayCommand] private async Task CreateAdminUserAsync()
    {
        if (!ValidateManagedDepartments()) return;
        if (NewFirstName.Trim().Length < 2 || NewLastName.Trim().Length < 2
            || string.IsNullOrWhiteSpace(NewEmail) || NewPassword.Length < 12)
        { ManagementMessage = "Ad ve soyad en az 2 karakter olmalı. E-posta ve en az 12 karakterli geçici şifre girin."; return; }
        try
        {
            await _api.CreateAdminUserAsync(NewFirstName.Trim(), NewLastName.Trim(), NewEmail.Trim(),
                NewPassword, SelectedRoleOption.Key, SelectedDepartment?.Id, PersonIsActive, PersonNeighborhood.Trim(), SelectedManagedDepartmentIds());
            NewPerson();
            await LoadManagementUiAsync();
            ManagementMessage = "Personel hesabı oluşturuldu ve veritabanına kaydedildi.";
        }
        catch (Exception error) { ManagementMessage = error.Message; }
    }
    [RelayCommand] private async Task SaveAdminUserAsync()
    {
        if (SelectedAdminUser is null) { ManagementMessage = "Düzenlemek için tablodan bir personel seçin."; return; }
        if (!ValidateManagedDepartments()) return;
        if (NewFirstName.Trim().Length < 2 || NewLastName.Trim().Length < 2 || string.IsNullOrWhiteSpace(NewEmail))
        { ManagementMessage = "Ad, soyad ve e-posta alanlarını doldurun."; return; }
        try
        {
            await _api.UpdateAdminUserAsync(SelectedAdminUser.Id, SelectedRoleOption.Key,
                SelectedDepartment?.Id, PersonIsActive, NewFirstName.Trim(), NewLastName.Trim(), NewEmail.Trim(), PersonNeighborhood.Trim(), SelectedManagedDepartmentIds(), SelectedAdminUser.Email);
            NewPerson();
            await LoadManagementUiAsync();
            ManagementMessage = "Personel bilgileri, rol ve müdürlük ataması kaydedildi.";
        }
        catch (Exception error) { ManagementMessage = error.Message; }
    }

    [RelayCommand]
    private void NewPerson()
    {
        SelectedAdminUser = null; NewFirstName = NewLastName = NewEmail = NewPassword = "";
        SelectedRoleOption = AdminRoleOptions.First(option => option.Key == "staff");
        SelectedDepartment = null; PersonIsActive = true;
        PersonNeighborhood = "";
        RefreshManagedDepartmentChoices();
        ManagementMessage = "Yeni personel için alanları doldurup Yeni Personeli Kaydet düğmesine basın.";
    }
    [RelayCommand] private async Task CreateDepartmentAsync()
    {
        if (string.IsNullOrWhiteSpace(NewDepartmentName)
            || string.IsNullOrWhiteSpace(NewDepartmentCode))
        { ErrorMessage = "Müdürlük adı ve kodu gereklidir."; return; }
        try
        {
            await _api.CreateDepartmentAsync(NewDepartmentName, NewDepartmentCode.ToUpperInvariant());
            NewDepartmentName = NewDepartmentCode = "";
            ErrorMessage = "Müdürlük oluşturuldu.";
            await LoadAdminDataAsync();
            if (CurrentPageKey == "departments") await LoadManagementUiAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    [RelayCommand] private async Task Refresh()
    { if (ShowOverview) await LoadDashboardAsync(); else if (!ShowExtras) await LoadRequestsAsync(); }

    [RelayCommand]
    private async Task CheckForUpdatesAsync()
    {
        if (IsUpdating) return;
        try
        {
            UpdateStatus = "Güncellemeler denetleniyor…";
            UpdateReleaseNotes = "";
            UpdateProgress = 0;
            _availableUpdate = await _updates.CheckAsync();
            UpdateAvailable = _availableUpdate is not null;
            UpdateStatus = _updates.LastCheckMessage;
            UpdateReleaseNotes = _availableUpdate?.ReleaseNotes ?? "";
        }
        catch (Exception error)
        {
            UpdateStatus = $"GitHub güncelleme kontrolü başarısız: {error.Message}";
            UpdateAvailable = false;
            UpdateReleaseNotes = "";
        }
    }

    [RelayCommand]
    private async Task InstallUpdateAsync()
    {
        if (_availableUpdate is null || IsUpdating) return;
        try
        {
            IsUpdating = true;
            UpdateStatus = $"{_availableUpdate.Version} indiriliyor…";
            var progress = new Progress<double>(value =>
            {
                UpdateProgress = value;
                UpdateStatus = $"GitHub'dan indiriliyor • %{value:0}";
            });
            await _updates.DownloadAndInstallAsync(_availableUpdate, progress);
            UpdateStatus = "Güncelleme başlatıldı; uygulama yeniden açılacak.";
            await Task.Delay(800);
            Application.Current.Shutdown();
        }
        catch (Exception error)
        {
            IsUpdating = false;
            UpdateStatus = $"Güncelleme başarısız: {error.Message}";
        }
    }

    [RelayCommand]
    private void ShowModule(string module) => NavigateUi(module switch
    {
        "field" => "map", "works" or "orders" => "tasks", "inventory" => "files",
        "comments" or "questions" => "requests", "content" => "announcements",
        "sms" => "notifications", "hours" => "municipality",
        "settings" => "settings", "profile" => "profile", _ => "announcements"
    });

    [RelayCommand]
    private void ToggleTheme()
    {
        ThemeService.Toggle();
        IsLightTheme = ThemeService.IsLight;
        ThemeNotice.Show(IsLightTheme ? "Açık tema etkinleştirildi." : "Koyu tema etkinleştirildi.");
    }

    [RelayCommand]
    private async Task SaveProfileAsync()
    {
        if (ProfileFirstName.Trim().Length < 2 || ProfileLastName.Trim().Length < 2)
        { ErrorMessage = "Ad ve soyad en az iki karakter olmalıdır."; return; }
        try
        {
            _user = await _api.UpdateProfileAsync(ProfileFirstName.Trim(), ProfileLastName.Trim());
            ProfileFirstName = _user.FirstName; ProfileLastName = _user.LastName;
            ErrorMessage = "Profil bilgileriniz başarıyla güncellendi.";
            NotifyRoleProperties();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }

    [RelayCommand]
    private async Task ChangePasswordAsync()
    {
        if (NewProfilePassword.Length < 12)
        { ErrorMessage = "Yeni şifre en az 12 karakter olmalıdır."; return; }
        if (NewProfilePassword != ConfirmProfilePassword)
        { ErrorMessage = "Yeni şifre ve doğrulama alanı eşleşmiyor."; return; }
        try
        {
            _user = await _api.UpdatePasswordAsync(CurrentPassword, NewProfilePassword);
            CurrentPassword = NewProfilePassword = ConfirmProfilePassword = "";
            ErrorMessage = "Şifreniz başarıyla değiştirildi.";
            NotifyRoleProperties(); await LoadSecurityAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }

    [RelayCommand] private async Task Logout()
    {
        try { await _api.LogoutAsync(); }
        catch { _api.ForgetLocalSession(); }
        _user = null; IsLoggedIn = false;
        ThemeNotice.Clear();
        ClearSessionViews();
        Identifier = ""; ErrorMessage = "";
        NotifyRoleProperties();
        Sessions.Clear(); MfaSetupSecret = MfaSetupCode = MfaRecoveryCodes = "";
    }

    private void NotifyRoleProperties()
    {
        OnPropertyChanged(nameof(UserDisplayName)); OnPropertyChanged(nameof(RoleLabel));
        OnPropertyChanged(nameof(SuperAdminMenuVisibility));
        OnPropertyChanged(nameof(ManagerMenuVisibility));
        OnPropertyChanged(nameof(ReportsMenuVisibility));
        OnPropertyChanged(nameof(NavigationGroups));
        OnPropertyChanged(nameof(QuickAccessItems));
        RefreshWorkspaceNavigation();
        OnPropertyChanged(nameof(SearchKindOptions));
        OnPropertyChanged(nameof(CanAssignRequests)); OnPropertyChanged(nameof(CanUpdateRequests));
        OnPropertyChanged(nameof(CanManagePlatform));
        OnPropertyChanged(nameof(CanManagePrivacy));
        OnPropertyChanged(nameof(CanViewDeliveries));
    }
    public void Dispose() { ThemeNotice.Dispose(); _api.Dispose(); _updates.Dispose(); }
}

public sealed record MetricCard(string Label, int Value);
public sealed record OptionItem(string Key, string Label);
