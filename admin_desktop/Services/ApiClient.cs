using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.Services;

public sealed class ApiClient
{
    private readonly HttpClient _http = new();
    private readonly SecureTokenStore _tokenStore = new();
    private readonly JsonSerializerOptions _json = new() { PropertyNameCaseInsensitive = true };
    private string? _accessToken;
    private string? _refreshToken;
    private bool _rememberSession;

    public ApiClient()
    {
        var baseUrl = Environment.GetEnvironmentVariable("AKILLI_BAYAT_API_URL")
            ?? "http://localhost:4000/api/";
        _http.BaseAddress = new Uri(baseUrl.EndsWith('/') ? baseUrl : baseUrl + "/");
        _http.Timeout = TimeSpan.FromSeconds(20);
        var saved = _tokenStore.Load();
        if (saved is not null)
        {
            (_accessToken, _refreshToken) = saved.Value;
            _rememberSession = true;
        }
    }

    public bool HasSavedSession =>
        _rememberSession && !string.IsNullOrWhiteSpace(_refreshToken);

    public async Task<AdminUser> LoginAsync(
        string identifier, string password, bool rememberSession)
    {
        var response = await _http.PostAsJsonAsync("auth/admin/login", new { identifier, password });
        var envelope = await ReadAsync<LoginResult>(response);
        _accessToken = envelope.AccessToken;
        _refreshToken = envelope.RefreshToken;
        _rememberSession = rememberSession;
        if (_rememberSession) _tokenStore.Save(_accessToken, _refreshToken);
        else _tokenStore.Clear();
        return envelope.User;
    }

    public Task<AdminUser> RestoreSessionAsync() =>
        GetAuthorizedAsync<AdminUser>("auth/me");

    public Task<DashboardData> DashboardAsync() =>
        GetAuthorizedAsync<DashboardData>("admin/dashboard");

    public Task<List<MunicipalityRequestDto>> RequestsAsync(string? status = null)
    {
        var path = "admin/requests?limit=100";
        if (!string.IsNullOrWhiteSpace(status) && status != "Tümü")
            path += $"&status={Uri.EscapeDataString(status)}";
        return GetAuthorizedAsync<List<MunicipalityRequestDto>>(path);
    }

    public Task<List<AdminUser>> AdminUsersAsync() =>
        GetAuthorizedAsync<List<AdminUser>>("admin/users");

    public Task<List<AdminUser>> StaffAsync() =>
        GetAuthorizedAsync<List<AdminUser>>("admin/staff");

    public Task<List<AdminUser>> CitizensAsync() =>
        GetAuthorizedAsync<List<AdminUser>>("admin/citizens");

    public Task<List<DepartmentDto>> DepartmentsAsync() =>
        GetAuthorizedAsync<List<DepartmentDto>>("admin/departments");

    public Task<AdminUser> UpdateProfileAsync(string firstName, string lastName) =>
        SendAuthorizedAsync<AdminUser>(
            HttpMethod.Patch, "profile", new { firstName, lastName });

    public Task<object> UpdatePasswordAsync(string currentPassword, string newPassword) =>
        SendAuthorizedAsync<object>(HttpMethod.Patch, "profile/password",
            new { currentPassword, newPassword });

    public Task<MunicipalityRequestDto> UpdateRequestAsync(
        string id, string status, string note) =>
        SendAuthorizedAsync<MunicipalityRequestDto>(
            HttpMethod.Patch, $"admin/requests/{id}", new { status, note });

    public Task<MunicipalityRequestDto> RequestAsync(string id) =>
        GetAuthorizedAsync<MunicipalityRequestDto>($"admin/requests/{id}");

    public Task<MunicipalityRequestDto> UpdateRequestAsync(
        string id, string status, string urgency, string? department,
        string? assignedStaff, string note, string citizenMessage) =>
        SendAuthorizedAsync<MunicipalityRequestDto>(HttpMethod.Patch, $"admin/requests/{id}", new
        {
            status, urgency,
            department = string.IsNullOrWhiteSpace(department) ? null : department,
            assignedStaff = string.IsNullOrWhiteSpace(assignedStaff) ? null : assignedStaff,
            note, citizenMessage,
        });

    public Task<object> DeleteRequestAsync(string id) =>
        SendAuthorizedAsync<object>(HttpMethod.Delete, $"admin/requests/{id}", null);

    public Task<AdminUser> CreateAdminUserAsync(
        string firstName, string lastName, string email, string password,
        string role, string? department) =>
        SendAuthorizedAsync<AdminUser>(HttpMethod.Post, "admin/users", new
        {
            firstName, lastName, email, password, role,
            department = string.IsNullOrWhiteSpace(department) ? null : department,
        });

    public Task<AdminUser> UpdateAdminUserAsync(
        string id, string role, string? department, bool isActive) =>
        SendAuthorizedAsync<AdminUser>(HttpMethod.Patch, $"admin/users/{id}", new
        {
            role, department = string.IsNullOrWhiteSpace(department) ? null : department,
            isActive,
        });

    public Task<DepartmentDto> CreateDepartmentAsync(string name, string code) =>
        SendAuthorizedAsync<DepartmentDto>(
            HttpMethod.Post, "admin/departments", new { name, code });

    public Task<List<ContentItemDto>> ContentAsync(string? type = null)
    {
        var path = "admin/content?limit=100";
        if (!string.IsNullOrWhiteSpace(type)) path += $"&type={Uri.EscapeDataString(type)}";
        return GetAuthorizedAsync<List<ContentItemDto>>(path);
    }

    public Task<ContentItemDto> CreateContentAsync(ContentItemDto item) =>
        SendAuthorizedAsync<ContentItemDto>(HttpMethod.Post, "admin/content", new
        {
            type = item.Type, title = item.Title, summary = item.Summary,
            body = item.Body, category = item.Category, status = item.Status,
            isCritical = item.IsCritical, publishAt = item.PublishAt,
            expiresAt = item.ExpiresAt,
        });

    public Task<ContentItemDto> UpdateContentAsync(ContentItemDto item) =>
        SendAuthorizedAsync<ContentItemDto>(HttpMethod.Patch, $"admin/content/{item.Id}", new
        {
            type = item.Type, title = item.Title, summary = item.Summary,
            body = item.Body, category = item.Category, status = item.Status,
            isCritical = item.IsCritical, publishAt = item.PublishAt,
            expiresAt = item.ExpiresAt,
        });

    public Task<object> DeleteContentAsync(string id) =>
        SendAuthorizedAsync<object>(HttpMethod.Delete, $"admin/content/{id}", null);

    public Task<NotificationCampaignDto> CreateNotificationAsync(
        string title, string message, string target, bool isCritical,
        DateTime scheduledAt, bool confirmCritical) =>
        SendAuthorizedAsync<NotificationCampaignDto>(HttpMethod.Post, "admin/notifications", new
        {
            title, message, target, isCritical,
            scheduledAt = scheduledAt.ToUniversalTime(), confirmCritical,
        });

    public Task<ReportSummaryDto> ReportSummaryAsync() =>
        GetAuthorizedAsync<ReportSummaryDto>("admin/reports/summary");

    public Task<List<AuditLogDto>> AuditLogsAsync() =>
        GetAuthorizedAsync<List<AuditLogDto>>("admin/audit-logs");

    public async Task LogoutAsync()
    {
        try
        {
            if (!string.IsNullOrEmpty(_refreshToken))
                await _http.PostAsJsonAsync("auth/logout", new { refreshToken = _refreshToken });
        }
        finally
        {
            _accessToken = _refreshToken = null;
            _rememberSession = false;
            _tokenStore.Clear();
        }
    }

    private async Task<T> GetAuthorizedAsync<T>(string path) where T : class
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);
        var response = await _http.SendAsync(request);
        if (response.StatusCode == HttpStatusCode.Unauthorized && await RefreshAsync())
        {
            using var retry = new HttpRequestMessage(HttpMethod.Get, path);
            retry.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);
            response = await _http.SendAsync(retry);
        }
        return await ReadAsync<T>(response);
    }

    private async Task<T> SendAuthorizedAsync<T>(
        HttpMethod method, string path, object? payload) where T : class
    {
        async Task<HttpResponseMessage> Send()
        {
            using var message = new HttpRequestMessage(method, path);
            if (payload is not null) message.Content = JsonContent.Create(payload);
            message.Headers.Authorization =
                new AuthenticationHeaderValue("Bearer", _accessToken);
            return await _http.SendAsync(message);
        }
        var response = await Send();
        if (response.StatusCode == HttpStatusCode.Unauthorized && await RefreshAsync())
            response = await Send();
        return await ReadAsync<T>(response);
    }

    private async Task<bool> RefreshAsync()
    {
        if (string.IsNullOrEmpty(_refreshToken)) return false;
        var response = await _http.PostAsJsonAsync("auth/refresh-token",
            new { refreshToken = _refreshToken });
        if (!response.IsSuccessStatusCode) { _tokenStore.Clear(); return false; }
        var result = await ReadAsync<LoginResult>(response);
        _accessToken = result.AccessToken;
        _refreshToken = result.RefreshToken;
        if (_rememberSession) _tokenStore.Save(_accessToken, _refreshToken);
        return true;
    }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response) where T : class
    {
        var text = await response.Content.ReadAsStringAsync();
        var envelope = JsonSerializer.Deserialize<ApiEnvelope<T>>(text, _json);
        if (!response.IsSuccessStatusCode || envelope is null || envelope.Data is null)
            throw new InvalidOperationException(envelope?.Message ?? "Sunucuya ulaşılamıyor.");
        return envelope.Data;
    }
}
