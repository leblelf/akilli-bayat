using System.Collections.ObjectModel;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using System.Windows;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.Services;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel : ObservableObject
{
    private readonly ApiClient _api = new();
    private readonly UpdateService _updates = new();
    private AdminUser? _user;
    private UpdateInfo? _availableUpdate;
    private string _currentModule = "announcements";
    private readonly string _moduleStorePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AkilliBayat", "module-records.json");
    private Dictionary<string, List<string>> _moduleRecords = [];

    [ObservableProperty] private string identifier = "admin@akillibayat.gov.tr";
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
    [ObservableProperty] private OptionItem selectedRoleOption =
        new("staff", "Personel");
    [ObservableProperty] private string newFirstName = "";
    [ObservableProperty] private string newLastName = "";
    [ObservableProperty] private string newEmail = "";
    [ObservableProperty] private string newPassword = "";
    [ObservableProperty] private string newDepartmentName = "";
    [ObservableProperty] private string newDepartmentCode = "";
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
    public ObservableCollection<AdminUser> StaffUsers { get; } = [];
    public ObservableCollection<string> GenericItems { get; } = [];
    public IReadOnlyList<OptionItem> AdminRoleOptions { get; } =
    [
        new("superAdmin", "Süper Yönetici"), new("president", "Belediye Başkanı"),
        new("vicePresident", "Başkan Yardımcısı"), new("manager", "Müdür"),
        new("staff", "Personel"), new("mukhtar", "Muhtar")
    ];
    public IReadOnlyList<OptionItem> StatusOptions { get; } =
    [
        new("", "Tüm Durumlar"), new("received", "Alındı"),
        new("underReview", "İnceleniyor"),
        new("forwarded", "Müdürlüğe Yönlendirildi"),
        new("assigned", "Personel Atandı"),
        new("inProgress", "İşlem Devam Ediyor"),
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

    private static readonly Dictionary<string, string> RoleLabels = new()
    {
        ["superAdmin"] = "Süper Admin", ["president"] = "Belediye Başkanı",
        ["vicePresident"] = "Başkan Yardımcısı", ["manager"] = "Müdür",
        ["staff"] = "Personel", ["mukhtar"] = "Muhtar",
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
    partial void OnIsEditorOpenChanged(bool value) =>
        OnPropertyChanged(nameof(EditorVisibility));
    partial void OnSelectedAdminUserChanged(AdminUser? value)
    {
        if (value is null) return;
        SelectedRoleOption = AdminRoleOptions.First(
            option => option.Key == value.Role);
        SelectedDepartment = Departments.FirstOrDefault(
            department => department.Id == value.Department?.Id);
    }

    public async Task LoginAsync(string password)
    {
        if (string.IsNullOrWhiteSpace(Identifier) || string.IsNullOrWhiteSpace(password))
        { ErrorMessage = "E-posta/telefon ve şifre zorunludur."; return; }
        try
        {
            ErrorMessage = "";
            LoginButtonText = "Giriş yapılıyor…";
            _user = await _api.LoginAsync(Identifier.Trim(), password, RememberMe);
            IsLoggedIn = true;
            NotifyRoleProperties();
            await LoadDashboardAsync();
            await CheckForUpdatesAsync();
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
            IsLoggedIn = true;
            RememberMe = true;
            NotifyRoleProperties();
            await LoadDashboardAsync();
            await CheckForUpdatesAsync();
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
            await _api.LogoutAsync();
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
        }
        catch (Exception error) { ErrorMessage = error.Message; }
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
            SelectedRequest = await _api.UpdateRequestAsync(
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
        if (string.IsNullOrWhiteSpace(NewFirstName) || string.IsNullOrWhiteSpace(NewLastName)
            || string.IsNullOrWhiteSpace(NewEmail) || NewPassword.Length < 12)
        { ErrorMessage = "Ad, soyad, e-posta ve en az 12 karakter parola gereklidir."; return; }
        try
        {
            await _api.CreateAdminUserAsync(NewFirstName, NewLastName, NewEmail,
                NewPassword, SelectedRoleOption.Key, SelectedDepartment?.Id);
            NewFirstName = NewLastName = NewEmail = NewPassword = "";
            ErrorMessage = "Personel hesabı oluşturuldu; ilk girişte parola değiştirilecek.";
            await LoadAdminDataAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    [RelayCommand] private async Task SaveAdminUserAsync()
    {
        if (SelectedAdminUser is null) return;
        try
        {
            await _api.UpdateAdminUserAsync(SelectedAdminUser.Id, SelectedRoleOption.Key,
                SelectedDepartment?.Id, SelectedAdminUser.IsActive);
            ErrorMessage = "Rol ve müdürlük ataması güncellendi.";
            await LoadAdminDataAsync();
        }
        catch (Exception error) { ErrorMessage = error.Message; }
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
    private void ShowModule(string module)
    {
        if (module == "profile")
        {
            ShowOverview = false; ShowUsers = false; ShowDepartments = false;
            ShowExtras = false; ShowProfile = true;
            ProfileFirstName = _user?.FirstName ?? "";
            ProfileLastName = _user?.LastName ?? "";
            ProfileEmail = _user?.Email ?? "";
            ErrorMessage = "";
            return;
        }
        _currentModule = module;
        ShowProfile = false; ShowOverview = false; ShowUsers = false; ShowDepartments = false; ShowExtras = true;
        GenericItems.Clear();
        (SectionTitle, SectionSubtitle) = module switch
        {
            "field" => ("Saha Kayıtları", "Mahalle, ekip ve konum bazlı saha kayıtlarını yönetin."),
            "works" => ("Aktif Çalışmalar", "Devam eden belediye çalışmalarını ve sorumlu ekipleri izleyin."),
            "inventory" => ("Envanter Yönetimi", "Araç, ekipman, malzeme ve stok durumlarını yönetin."),
            "orders" => ("İş Emirleri", "Birimlere gönderilen iş emirlerini ve tamamlanma durumlarını takip edin."),
            "comments" => ("Vatandaş Yorumları", "Mobil uygulamadan gelen yorumları yayınlayın veya yanıtlayın."),
            "questions" => ("Sorular ve Mesajlar", "Vatandaşların ilettiği soruları cevaplayın."),
            "content" => ("Uygulama İçerikleri", "Mobil uygulamadaki başlık, duyuru ve yardım metinlerini düzenleyin."),
            "sms" => ("SMS / Bildirim Gönder", "Kayıtlı vatandaşlara veya seçili gruplara bilgilendirme gönderin."),
            "hours" => ("Çalışma Saatleri", "Hizmet ve randevu saatlerini gün bazında açıp kapatın."),
            "settings" => ("Kurum Ayarları", "Belediye iletişim, adres ve uygulama yapılandırmasını yönetin."),
            "profile" => ("Yönetici Profili", "Giriş yapan yöneticinin profil ve güvenlik bilgilerini düzenleyin."),
            _ => ("Duyurular", "Belediye duyurularını hazırlayın ve yayınlayın.")
        };
        (PrimaryFieldLabel, DetailFieldLabel) = module switch
        {
            "inventory" => ("Araç / Malzeme Adı", "Stok, durum ve açıklama"),
            "orders" => ("İş Emri Başlığı", "Birim, sorumlu ve durum"),
            "comments" => ("Vatandaş / Konu", "Yanıt metni"),
            "questions" => ("Vatandaş / Soru", "Verilecek yanıt"),
            "content" => ("İçerik Başlığı", "Yayınlanacak metin"),
            "sms" => ("Telefon / Alıcı Grubu", "Gönderilecek mesaj"),
            "hours" => ("Saat Aralığı", "Açık / Kapalı ve not"),
            "settings" => ("Ayar Adı", "Ayar değeri"),
            "profile" => ("Profil Bilgisi", "Yeni değer"),
            _ => ("Kayıt Başlığı", "Açıklama ve durum")
        };
        IsEditorOpen = false;
        SeedGenericItems(module);
    }

    [RelayCommand]
    private void ToggleTheme()
    {
        ThemeService.Toggle();
        IsLightTheme = ThemeService.IsLight;
        ErrorMessage = IsLightTheme ? "Açık tema etkinleştirildi." : "Koyu tema etkinleştirildi.";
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
        if (NewProfilePassword.Length < 8)
        { ErrorMessage = "Yeni şifre en az 8 karakter olmalıdır."; return; }
        if (NewProfilePassword != ConfirmProfilePassword)
        { ErrorMessage = "Yeni şifre ve doğrulama alanı eşleşmiyor."; return; }
        try
        {
            await _api.UpdatePasswordAsync(CurrentPassword, NewProfilePassword);
            CurrentPassword = NewProfilePassword = ConfirmProfilePassword = "";
            ErrorMessage = "Şifreniz başarıyla değiştirildi.";
        }
        catch (Exception error) { ErrorMessage = error.Message; }
    }

    [RelayCommand]
    private void NewGenericItem()
    {
        SelectedGenericItem = null;
        NewRecordTitle = ""; NewRecordDetail = "";
        EditorTitle = $"Yeni {SectionTitle} Kaydı";
        IsEditorOpen = true;
        ErrorMessage = "";
    }

    [RelayCommand]
    private void EditGenericItem()
    {
        if (SelectedGenericItem is null)
        { ErrorMessage = "Önce düzenlemek istediğiniz kaydı seçin."; return; }
        var parts = SelectedGenericItem.Split("  •  ", 2);
        NewRecordTitle = parts[0];
        NewRecordDetail = parts.Length > 1 ? parts[1] : "";
        EditorTitle = "Seçili Kaydı Düzenle";
        IsEditorOpen = true;
    }

    [RelayCommand]
    private void SaveGenericItem()
    {
        if (string.IsNullOrWhiteSpace(NewRecordTitle))
        { ErrorMessage = "Başlık veya alıcı bilgisi zorunludur."; return; }
        var detail = string.IsNullOrWhiteSpace(NewRecordDetail) ? "Yeni kayıt" : NewRecordDetail.Trim();
        var saved = $"{NewRecordTitle.Trim()}  •  {detail}";
        if (SelectedGenericItem is not null)
        {
            var index = GenericItems.IndexOf(SelectedGenericItem);
            if (index >= 0) GenericItems[index] = saved;
        }
        else GenericItems.Insert(0, saved);
        SaveCurrentModule();
        NewRecordTitle = ""; NewRecordDetail = "";
        SelectedGenericItem = null;
        IsEditorOpen = false;
        ErrorMessage = "Kayıt başarıyla kaydedildi.";
    }

    [RelayCommand]
    private void CancelEditor()
    {
        NewRecordTitle = ""; NewRecordDetail = "";
        SelectedGenericItem = null;
        IsEditorOpen = false;
        ErrorMessage = "İşlem iptal edildi.";
    }

    [RelayCommand]
    private void DeleteGenericItem()
    {
        if (SelectedGenericItem is null) return;
        GenericItems.Remove(SelectedGenericItem);
        SaveCurrentModule();
        SelectedGenericItem = null;
        ErrorMessage = "Seçili kayıt kaldırıldı.";
    }

    private void SeedGenericItems(string module)
    {
        LoadModuleStore();
        if (_moduleRecords.TryGetValue(module, out var savedRows))
        {
            foreach (var row in savedRows) GenericItems.Add(row);
            return;
        }
        var rows = module switch
        {
            "field" => new[] { "Cumhuriyet Mahallesi  •  Yol kontrolü / Fen İşleri", "Yeni Mahalle  •  Park bakım incelemesi" },
            "works" => new[] { "Ana şebeke bakım çalışması  •  Devam ediyor", "Kaldırım yenileme  •  Ekip atandı" },
            "inventory" => new[] { "Kazıcı yükleyici 01  •  Aktif", "Parke taşı  •  2.450 adet", "Çöp konteyneri  •  18 adet" },
            "orders" => new[] { "İE-2026-1042  •  Fen İşleri / İşlemde", "İE-2026-1041  •  Temizlik / Tamamlandı" },
            "comments" => new[] { "Ayşe K.  •  Park temizliği için teşekkürler.", "Mehmet T.  •  Talebim hızlı çözüldü." },
            "questions" => new[] { "Su kesintisi ne zaman bitecek?  •  Yanıt bekliyor", "Sokak hayvanı bildirimi  •  Cevaplandı" },
            "content" => new[] { "Ana sayfa karşılama metni  •  Yayında", "Acil numaralar  •  Güncellendi", "Sık sorulan sorular  •  12 içerik" },
            "sms" => new[] { "Su kesintisi bildirimi  •  342 alıcı", "Etkinlik duyurusu  •  Gönderildi" },
            "hours" => new[] { "08:30 - 12:30  •  Açık", "13:30 - 17:30  •  Açık", "Hafta sonu  •  Kapalı" },
            "settings" => new[] { "Çorum Bayat Belediyesi  •  Kurum adı", "0364 381 30 04  •  Telefon", "Bayat / Çorum  •  Adres" },
            "profile" => new[] { $"{UserDisplayName}  •  {RoleLabel}", "İki adımlı doğrulama  •  Öneriliyor" },
            _ => new[] { "Planlı su kesintisi  •  Yayında", "Kültür merkezi etkinliği  •  Taslak" }
        };
        foreach (var row in rows) GenericItems.Add(row);
        SaveCurrentModule();
    }

    private void LoadModuleStore()
    {
        if (_moduleRecords.Count > 0 || !File.Exists(_moduleStorePath)) return;
        try
        {
            _moduleRecords = JsonSerializer.Deserialize<Dictionary<string, List<string>>>(
                File.ReadAllText(_moduleStorePath)) ?? [];
        }
        catch { _moduleRecords = []; }
    }

    private void SaveCurrentModule()
    {
        try
        {
            _moduleRecords[_currentModule] = GenericItems.ToList();
            Directory.CreateDirectory(Path.GetDirectoryName(_moduleStorePath)!);
            File.WriteAllText(_moduleStorePath,
                JsonSerializer.Serialize(_moduleRecords, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch (Exception error) { ErrorMessage = $"Kayıt saklanamadı: {error.Message}"; }
    }
    [RelayCommand] private async Task Logout()
    {
        await _api.LogoutAsync();
        _user = null; IsLoggedIn = false;
        Identifier = "admin@akillibayat.gov.tr"; ErrorMessage = "";
        NotifyRoleProperties();
    }

    private void NotifyRoleProperties()
    {
        OnPropertyChanged(nameof(UserDisplayName)); OnPropertyChanged(nameof(RoleLabel));
        OnPropertyChanged(nameof(SuperAdminMenuVisibility));
        OnPropertyChanged(nameof(ManagerMenuVisibility));
        OnPropertyChanged(nameof(ReportsMenuVisibility));
    }
}

public sealed record MetricCard(string Label, int Value);
public sealed record OptionItem(string Key, string Label);
