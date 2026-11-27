using System.Collections.ObjectModel;
using System.Windows;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace AkilliBayatAdmin.ViewModels;

public partial class MainViewModel
{
    private string _mfaChallenge = "";
    [ObservableProperty] private bool isMfaChallengePending;
    [ObservableProperty] private string mfaLoginCode = "";
    [ObservableProperty] private bool mfaEnabled;
    [ObservableProperty] private string securityNotice = "";
    [ObservableProperty] private string mfaSetupSecret = "";
    [ObservableProperty] private string mfaSetupCode = "";
    [ObservableProperty] private string mfaRecoveryCodes = "";
    public ObservableCollection<SessionDto> Sessions { get; } = [];

    private async Task FinishLoginAsync(AdminUser user)
    {
        ClearSessionViews();
        _user = user; IsLoggedIn = true; IsMfaChallengePending = false;
        _mfaChallenge = MfaLoginCode = "";
        NotifyRoleProperties();
        if (_user.MustChangePassword || _user.MfaEnrollmentRequired)
        {
            SecurityNotice = "Hesap güvenliği için önce zorunlu şifre değişikliği ve iki aşamalı doğrulama kurulumunu tamamlayın.";
            NavigateUi("profile");
        }
        else { NavigateUi("dashboard"); await LoadDashboardAsync(); await RefreshInboxAsync(); }
    }

    private void ClearSessionViews()
    {
        _contentLoadGeneration++;
        ClearGlobalSearch();
        ClearInbox();
        ClearSurveyResults();
        ClearPlatform();
        _operationLoadGeneration++; OperationRecords.Clear(); OperationMetrics.Clear(); SelectedOperation = null; OperationMessage = "";
        Requests.Clear(); AdminUsers.Clear(); Citizens.Clear(); Departments.Clear(); StaffUsers.Clear(); Neighborhoods.Clear();
        UiRequests.Clear(); UiKpis.Clear(); UiActivities.Clear(); UiPeople.Clear(); UiDepartments.Clear();
        UiContentRows.Clear(); UiKanban.Clear(); UiAuditRows.Clear(); UiServiceCards.Clear(); ContentItems.Clear();
        MetricCards.Clear(); StatusRows.Clear(); CategoryRows.Clear(); DashboardNeighborhoodRows.Clear(); DashboardTrendRows.Clear(); DashboardTrendPoints.Clear();
        ReportStatusRows.Clear(); ReportNeighborhoodRows.Clear(); RequestAttachments.Clear();
        SelectedRequest = null; SelectedAdminUser = null; SelectedCitizen = null; SelectedContent = null; SelectedNeighborhood = null;
        IsRequestDetailOpen = IsContentEditorOpen = IsEditorOpen = false;
        MfaSetupSecret = MfaSetupCode = MfaRecoveryCodes = ""; Sessions.Clear();
        NewPassword = CurrentPassword = NewProfilePassword = ConfirmProfilePassword = "";
        EditingDepartment = null; PersonNeighborhood = "";
        ManagedDepartmentChoices.Clear();
    }
    [RelayCommand]
    private async Task VerifyLoginMfaAsync()
    {
        if (!IsMfaChallengePending || string.IsNullOrWhiteSpace(MfaLoginCode)) return;
        try { await FinishLoginAsync(await _api.CompleteMfaAsync(_mfaChallenge, MfaLoginCode.Trim())); ErrorMessage = ""; }
        catch (Exception error) { ErrorMessage = error.Message; }
    }
    [RelayCommand]
    private void CancelLoginMfa() { _mfaChallenge = MfaLoginCode = ""; IsMfaChallengePending = false; ErrorMessage = ""; }

    public Task<string> RequestPasswordResetAsync() => _api.RequestPasswordResetAsync(Identifier.Trim());
    public Task ResetPasswordWithTokenAsync(string token, string password) => _api.ResetPasswordAsync(token.Trim(), password);

    [RelayCommand]
    private async Task LoadSecurityAsync()
    {
        try
        {
            var state = await _api.SecurityStateAsync();
            MfaEnabled = state.MfaEnabled;
            if (_user is not null) { _user.MustChangePassword = state.MustChangePassword; _user.MfaEnrollmentRequired = state.MfaRequired && !state.MfaEnabled; }
            SecurityNotice = state.MustChangePassword ? "İlk girişte şifrenizi değiştirmeniz gerekiyor."
                : state.MfaRequired && !state.MfaEnabled ? "Bu rol için iki aşamalı doğrulama kurulumu zorunlu."
                : state.MfaEnabled ? "İki aşamalı doğrulama açık." : "İki aşamalı doğrulama henüz etkinleştirilmedi.";
            var sessions = await _api.SessionsAsync(); Sessions.Clear(); foreach (var session in sessions) Sessions.Add(session);
            NotifyRoleProperties();
        }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
    public async Task BeginMfaEnrollmentAsync(string password)
    {
        try
        {
            var enrollment = await _api.EnrollMfaAsync(password);
            MfaSetupSecret = enrollment.Secret;
            MfaRecoveryCodes = "";
            SecurityNotice = "Bu anahtarı doğrulayıcı uygulamanıza ekleyin ve 6 haneli kodla onaylayın. Anahtarı kimseyle paylaşmayın.";
        }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
    [RelayCommand]
    private async Task ConfirmMfaSetupAsync()
    {
        try
        {
            var codes = await _api.ConfirmMfaAsync(MfaSetupCode.Trim());
            MfaSetupCode = MfaSetupSecret = "";
            MfaRecoveryCodes = string.Join("\n", codes);
            await LoadSecurityAsync();
            SecurityNotice = "İki aşamalı doğrulama etkin. Kurtarma kodlarını güvenli bir yerde saklayın; tekrar gösterilmeyecek.";
        }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
    public async Task DisableMfaWithPasswordAsync(string password)
    {
        if (MessageBox.Show("İki aşamalı doğrulama kapatılsın mı? Rol politikası zorunlu tutuyorsa işlem reddedilir.", "Güvenlik Onayı", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.DisableMfaAsync(password, MfaSetupCode.Trim()); MfaSetupCode = MfaSetupSecret = MfaRecoveryCodes = ""; await LoadSecurityAsync(); }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
    [RelayCommand]
    private async Task RevokeSessionAsync(SessionDto session)
    {
        if (MessageBox.Show("Seçilen cihazın oturumu sonlandırılsın mı?", "Oturumu Sonlandır", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try
        {
            await _api.RevokeSessionAsync(session.Id);
            if (session.Current) { _api.ForgetLocalSession(); IsLoggedIn = false; _user = null; ClearSessionViews(); NotifyRoleProperties(); }
            else await LoadSecurityAsync();
        }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
    [RelayCommand]
    private async Task LogoutAllSessionsAsync()
    {
        if (MessageBox.Show("Bu cihaz dahil tüm oturumlarınız kapatılsın mı?", "Tüm Oturumları Kapat", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try { await _api.LogoutAllAsync(); _api.ForgetLocalSession(); _user = null; IsLoggedIn = false; ClearSessionViews(); NotifyRoleProperties(); }
        catch (Exception error) { SecurityNotice = error.Message; }
    }
}
