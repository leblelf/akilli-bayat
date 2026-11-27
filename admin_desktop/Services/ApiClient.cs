using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.IO;
using System.Text.Json;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.Services;

public sealed partial class ApiClient : IDisposable
{
    private readonly HttpClient _http = new(new HttpClientHandler { AllowAutoRedirect = false });
    private readonly SecureTokenStore _tokenStore;
    private readonly SemaphoreSlim _refreshGate = new(1, 1);
    private readonly string? _configurationError;
    private readonly JsonSerializerOptions _json = new() { PropertyNameCaseInsensitive = true };
    private string? _accessToken;
    private string? _refreshToken;
    private bool _rememberSession;

    public ApiClient()
    {
        try { _http.BaseAddress = ClientSecurityPolicy.ValidateApiAddress(ClientSecurityPolicy.ConfiguredApiAddress); }
        catch (InvalidOperationException error) { _configurationError = error.Message; }
        _tokenStore = new SecureTokenStore(_http.BaseAddress?.AbsoluteUri ?? "unconfigured");
        _http.Timeout = TimeSpan.FromSeconds(150);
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
        var result = await BeginLoginAsync(identifier, password, rememberSession);
        if (result.MfaRequired) throw new InvalidOperationException("İki aşamalı doğrulama kodu gereklidir.");
        return result.User;
    }

    public async Task<LoginResult> BeginLoginAsync(string identifier, string password, bool rememberSession)
    {
        EnsureConfigured();
        await VerifyDemoEndpointAsync();
        _rememberSession = rememberSession;
        using var response = await _http.PostAsJsonAsync("auth/admin/login", new { identifier, password });
        var result = await ReadAsync<LoginResult>(response);
        if (!result.MfaRequired) AcceptSession(result);
        return result;
    }

    public async Task<AdminUser> CompleteMfaAsync(string challengeToken, string code)
    {
        EnsureConfigured();
        using var response = await _http.PostAsJsonAsync("auth/mfa/verify", new { challengeToken, code });
        var result = await ReadAsync<LoginResult>(response); AcceptSession(result); return result.User;
    }

    public Task<SecurityStateDto> SecurityStateAsync() => GetAuthorizedAsync<SecurityStateDto>("auth/security");
    public Task<List<SessionDto>> SessionsAsync() => GetAuthorizedAsync<List<SessionDto>>("auth/sessions");
    public Task<object> RevokeSessionAsync(string id) => SendAuthorizedAsync<object>(HttpMethod.Delete, "auth/sessions/" + Uri.EscapeDataString(id), null);
    public Task<object> LogoutAllAsync() => SendAuthorizedAsync<object>(HttpMethod.Post, "auth/logout-all", null);
    public Task<MfaEnrollmentDto> EnrollMfaAsync(string currentPassword) =>
        SendAuthorizedAsync<MfaEnrollmentDto>(HttpMethod.Post, "auth/mfa/enroll", new { currentPassword });
    public async Task<List<string>> ConfirmMfaAsync(string code)
    {
        var result = await SendAuthorizedAsync<LoginResult>(HttpMethod.Post, "auth/mfa/confirm", new { code });
        AcceptSession(result); return result.RecoveryCodes;
    }
    public async Task DisableMfaAsync(string currentPassword, string code)
    {
        AcceptSession(await SendAuthorizedAsync<LoginResult>(HttpMethod.Post, "auth/mfa/disable", new { currentPassword, code }));
    }
    public async Task<string> RequestPasswordResetAsync(string identifier)
    {
        EnsureConfigured();
        using var response = await _http.PostAsJsonAsync("auth/forgot-password", new { identifier });
        return await ReadMessageAsync(response);
    }
    public async Task ResetPasswordAsync(string token, string newPassword)
    {
        EnsureConfigured();
        using var response = await _http.PostAsJsonAsync("auth/reset-password", new { token, newPassword });
        await ReadMessageAsync(response);
    }

    public async Task<AdminUser> RestoreSessionAsync()
    {
        await VerifyDemoEndpointAsync();
        return await GetAuthorizedAsync<AdminUser>("auth/me");
    }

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

    public Task<AdminUser> CitizenAsync(string id) =>
        GetAuthorizedAsync<AdminUser>($"admin/citizens/{id}");

    public Task<List<DepartmentDto>> DepartmentsAsync() =>
        GetAuthorizedAsync<List<DepartmentDto>>("admin/departments");

    public Task<List<NeighborhoodDto>> NeighborhoodsAsync() =>
        GetAuthorizedAsync<List<NeighborhoodDto>>("admin/neighborhoods");

    public Task<MunicipalityInfoDto> MunicipalityInfoAsync() =>
        GetAuthorizedAsync<MunicipalityInfoDto>("public/municipality");
    public Task<WebsiteSyncResultDto> SyncWebsiteAsync() =>
        SendAuthorizedAsync<WebsiteSyncResultDto>(HttpMethod.Post, "admin/municipality/sync", null);

    public Task<NeighborhoodDto> CreateNeighborhoodAsync(string name, string district, string city) =>
        SendAuthorizedAsync<NeighborhoodDto>(HttpMethod.Post, "admin/neighborhoods", new { name, district, city });

    public Task<NeighborhoodDto> UpdateNeighborhoodAsync(string id, string name, string district, string city, bool isActive) =>
        SendAuthorizedAsync<NeighborhoodDto>(HttpMethod.Patch, $"admin/neighborhoods/{id}", new { name, district, city, isActive });

    public Task<NeighborhoodDto> AddStreetAsync(string neighborhoodId, string name) =>
        SendAuthorizedAsync<NeighborhoodDto>(HttpMethod.Post, $"admin/neighborhoods/{neighborhoodId}/streets", new { name });

    public Task<NeighborhoodDto> DeleteStreetAsync(string neighborhoodId, string streetId) =>
        SendAuthorizedAsync<NeighborhoodDto>(HttpMethod.Delete, $"admin/neighborhoods/{neighborhoodId}/streets/{streetId}", null);

    public Task<object> DeleteNeighborhoodAsync(string id) =>
        SendAuthorizedAsync<object>(HttpMethod.Delete, $"admin/neighborhoods/{id}", null);

    public Task<AdminUser> UpdateProfileAsync(string firstName, string lastName) =>
        SendAuthorizedAsync<AdminUser>(
            HttpMethod.Patch, "profile", new { firstName, lastName });

    public async Task<AdminUser> UpdatePasswordAsync(string currentPassword, string newPassword)
    {
        var result = await SendAuthorizedAsync<LoginResult>(HttpMethod.Patch, "profile/password", new { currentPassword, newPassword });
        AcceptSession(result); return result.User;
    }

    public Task<MunicipalityRequestDto> UpdateRequestAsync(
        string id, string status, string note) =>
        SendAuthorizedAsync<MunicipalityRequestDto>(
            HttpMethod.Patch, $"admin/requests/{id}", new { status, note });

    public Task<MunicipalityRequestDto> RequestAsync(string id) =>
        GetAuthorizedAsync<MunicipalityRequestDto>($"admin/requests/{id}");

    public Task<MunicipalityRequestDto> UpdateStaffRequestAsync(string id, string status, string note, string citizenMessage) =>
        SendAuthorizedAsync<MunicipalityRequestDto>(HttpMethod.Patch, $"admin/requests/{id}", new { status, note, citizenMessage });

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
        string role, string? department, bool isActive = true, string? neighborhood = null, IEnumerable<string>? managedDepartments = null)
    {
        var payload = new Dictionary<string, object?> { ["firstName"] = firstName, ["lastName"] = lastName,
            ["email"] = email, ["password"] = password, ["role"] = role, ["isActive"] = isActive,
            ["department"] = string.IsNullOrWhiteSpace(department) ? null : department };
        if (!string.IsNullOrWhiteSpace(neighborhood)) payload["neighborhood"] = neighborhood;
        if (managedDepartments is not null) payload["managedDepartments"] = managedDepartments.ToArray();
        return SendAuthorizedAsync<AdminUser>(HttpMethod.Post, "admin/users", payload);
    }

    public Task<AdminUser> UpdateAdminUserAsync(
        string id, string role, string? department, bool isActive,
        string firstName, string lastName, string email, string? neighborhood = null, IEnumerable<string>? managedDepartments = null, string? existingEmail = null)
    {
        var payload = new Dictionary<string, object?> { ["firstName"] = firstName, ["lastName"] = lastName,
            ["email"] = email, ["role"] = role, ["isActive"] = isActive,
            ["department"] = string.IsNullOrWhiteSpace(department) ? null : department };
        if (!string.IsNullOrWhiteSpace(neighborhood)) payload["neighborhood"] = neighborhood;
        if (managedDepartments is not null) payload["managedDepartments"] = managedDepartments.ToArray();
        if (string.Equals(existingEmail, email, StringComparison.Ordinal)) payload.Remove("email");
        return SendAuthorizedAsync<AdminUser>(HttpMethod.Patch, $"admin/users/{id}", payload);
    }

    public Task<AdminUser> CreateCitizenAsync(string firstName, string lastName, string? email, string? phone, string neighborhood, string address, bool isActive = true) =>
        SendAuthorizedAsync<AdminUser>(HttpMethod.Post, "admin/citizens", new { firstName, lastName, email, phone, neighborhood, address, isActive });

    public Task<AdminUser> UpdateCitizenAsync(string id, string firstName, string lastName, string? email, string? phone, string neighborhood, string address, bool isActive) =>
        SendAuthorizedAsync<AdminUser>(HttpMethod.Patch, $"admin/citizens/{id}", new { firstName, lastName, email, phone, neighborhood, address, isActive });

    public Task<object> DeleteCitizenAsync(string id) =>
        SendAuthorizedAsync<object>(HttpMethod.Delete, $"admin/citizens/{id}", null);

    public Task<DepartmentDto> CreateDepartmentAsync(string name, string code) =>
        SendAuthorizedAsync<DepartmentDto>(
            HttpMethod.Post, "admin/departments", new { name, code });

    public Task<DepartmentDto> UpdateDepartmentAsync(string id, string name, string code, bool isActive) =>
        SendAuthorizedAsync<DepartmentDto>(HttpMethod.Patch, $"admin/departments/{id}", new { name, code, isActive });

    public Task<object> DeleteDepartmentAsync(string id) =>
        SendAuthorizedAsync<object>(HttpMethod.Delete, $"admin/departments/{id}", null);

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
            details = item.Details, startAt = item.StartAt, endAt = item.EndAt,
        });

    public Task<ContentItemDto> UpdateContentAsync(ContentItemDto item) =>
        SendAuthorizedAsync<ContentItemDto>(HttpMethod.Patch, $"admin/content/{item.Id}", new
        {
            type = item.Type, title = item.Title, summary = item.Summary,
            body = item.Body, category = item.Category, status = item.Status,
            isCritical = item.IsCritical, publishAt = item.PublishAt,
            expiresAt = item.ExpiresAt,
            details = item.Details, startAt = item.StartAt, endAt = item.EndAt,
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

    public Task<MunicipalitySettingsDto> SettingsAsync() => GetAuthorizedAsync<MunicipalitySettingsDto>("admin/settings");
    public Task<MunicipalitySettingsDto> SaveSettingsAsync(MunicipalitySettingsDto settings) =>
        SendAuthorizedAsync<MunicipalitySettingsDto>(HttpMethod.Patch, "admin/settings", settings);
    public Task<List<FileMetadataDto>> RequestAttachmentsAsync(string id) => GetAuthorizedAsync<List<FileMetadataDto>>($"requests/{id}/attachments");
    public Task<object> DeleteAttachmentAsync(string id) => SendAuthorizedAsync<object>(HttpMethod.Delete, $"files/{id}", null);
    public async Task<FileMetadataDto> UploadAttachmentAsync(string requestId, string path)
    {
        var info = new FileInfo(path);
        if (info.Length <= 0 || info.Length > 10 * 1024 * 1024) throw new InvalidOperationException("Dosya en fazla 10 MB olabilir.");
        var extension = info.Extension.ToLowerInvariant();
        if (extension is not (".jpg" or ".jpeg" or ".png" or ".pdf")) throw new InvalidOperationException("Yalnızca JPG, PNG ve PDF yüklenebilir.");
        using var response = await SendAuthorizedRawAsync(HttpMethod.Post, $"requests/{requestId}/attachments", () =>
        {
            var form = new MultipartFormDataContent(); var stream = new StreamContent(File.OpenRead(path));
            stream.Headers.ContentType = new MediaTypeHeaderValue(extension == ".pdf" ? "application/pdf" : extension == ".png" ? "image/png" : "image/jpeg");
            form.Add(stream, "file", info.Name); return form;
        });
        return await ReadAsync<FileMetadataDto>(response);
    }
    public async Task DownloadAttachmentAsync(string id, string path)
    {
        using var response = await SendAuthorizedRawAsync(HttpMethod.Get, $"files/{id}/download", () => null);
        if (!response.IsSuccessStatusCode) { await ReadAsync<object>(response); return; }
        await using var input = await response.Content.ReadAsStreamAsync();
        await using var output = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None);
        var buffer = new byte[81920]; long total = 0; int count;
        while ((count = await input.ReadAsync(buffer)) > 0)
        { total += count; if (total > 10 * 1024 * 1024) throw new InvalidDataException("İndirilen dosya boyut sınırını aştı."); await output.WriteAsync(buffer.AsMemory(0, count)); }
    }
    public async Task<string> ReportCsvAsync(DateTime? from, DateTime? to)
    {
        var query = new List<string>();
        if (from.HasValue) query.Add("from=" + Uri.EscapeDataString(from.Value.ToUniversalTime().ToString("O")));
        if (to.HasValue) query.Add("to=" + Uri.EscapeDataString(to.Value.Date.AddDays(1).ToUniversalTime().ToString("O")));
        using var response = await SendAuthorizedRawAsync(HttpMethod.Get, "admin/reports/export.csv?" + string.Join("&", query), () => null);
        if (!response.IsSuccessStatusCode) { await ReadAsync<object>(response); return ""; }
        await response.Content.LoadIntoBufferAsync(10 * 1024 * 1024);
        return await response.Content.ReadAsStringAsync();
    }

    public async Task LogoutAsync()
    {
        try
        {
            if (!string.IsNullOrEmpty(_refreshToken) && _configurationError is null)
            {
                using var response = await _http.PostAsJsonAsync("auth/logout", new { refreshToken = _refreshToken });
            }
        }
        finally { ForgetLocalSession(); }
    }

    public void ForgetLocalSession()
    {
        _accessToken = _refreshToken = null; _rememberSession = false;
        _tokenStore.Clear();
    }

    private void EnsureConfigured()
    {
        if (_configurationError is not null) throw new InvalidOperationException(_configurationError);
    }

    private void AcceptSession(LoginResult result)
    {
        if (string.IsNullOrWhiteSpace(result.AccessToken) || string.IsNullOrWhiteSpace(result.RefreshToken))
            throw new InvalidOperationException("Sunucu geçerli oturum bilgisi döndürmedi.");
        _accessToken = result.AccessToken; _refreshToken = result.RefreshToken;
        if (_rememberSession) _tokenStore.Save(_accessToken, _refreshToken);
        else _tokenStore.Clear();
    }

    private async Task<T> GetAuthorizedAsync<T>(string path) where T : class =>
        await SendAuthorizedAsync<T>(HttpMethod.Get, path, null);

    private async Task<T> SendAuthorizedAsync<T>(HttpMethod method, string path, object? payload) where T : class
    {
        using var response = await SendAuthorizedRawAsync(method, path, () => payload is null ? null : JsonContent.Create(payload));
        if (response.StatusCode == HttpStatusCode.NoContent && typeof(T) == typeof(object)) return (T)(object)new object();
        return await ReadAsync<T>(response);
    }

    private async Task<HttpResponseMessage> SendAuthorizedRawAsync(HttpMethod method, string path, Func<HttpContent?> content)
    {
        EnsureConfigured();
        var tokenUsed = _accessToken;
        async Task<HttpResponseMessage> Send()
        {
            using var request = new HttpRequestMessage(method, path);
            request.Content = content();
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);
            return await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        }
        var response = await Send();
        try {
            if (response.StatusCode == HttpStatusCode.Unauthorized && await RefreshAsync(tokenUsed))
            {
                response.Dispose();
                response = await Send();
            }
            return response;
        }
        catch { response.Dispose(); throw; }
    }

    private async Task<bool> RefreshAsync(string? tokenUsed)
    {
        await _refreshGate.WaitAsync();
        try
        {
            if (!string.Equals(tokenUsed, _accessToken, StringComparison.Ordinal) && !string.IsNullOrWhiteSpace(_accessToken))
                return true;
            if (string.IsNullOrWhiteSpace(_refreshToken)) return false;
            using var response = await _http.PostAsJsonAsync("auth/refresh-token", new { refreshToken = _refreshToken });
            if (!response.IsSuccessStatusCode)
            {
                if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.BadRequest)
                    ForgetLocalSession();
                return false;
            }
            AcceptSession(await ReadAsync<LoginResult>(response));
            return true;
        }
        finally { _refreshGate.Release(); }
    }

    private static async Task<string> ReadMessageAsync(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        try
        {
            using var document = JsonDocument.Parse(text);
            var root = document.RootElement;
            var message = root.TryGetProperty("message", out var value) ? value.GetString() : null;
            if (!response.IsSuccessStatusCode)
                throw new ApiException(message ?? "İşlem tamamlanamadı.",
                    root.TryGetProperty("code", out var code) ? code.GetString() : null);
            return message ?? "İşlem tamamlandı.";
        }
        catch (JsonException) { throw new InvalidOperationException("Sunucu yanıtı okunamadı."); }
    }

    public void Dispose() { _http.Dispose(); _refreshGate.Dispose(); }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response) where T : class
    {
        var text = await response.Content.ReadAsStringAsync();
        ApiEnvelope<T>? envelope;
        try { envelope = JsonSerializer.Deserialize<ApiEnvelope<T>>(text, _json); }
        catch (JsonException) { throw new InvalidOperationException("Sunucu yanıtı okunamadı. Sayfayı yenileyerek kaydın durumunu kontrol edin."); }
        if (!response.IsSuccessStatusCode || envelope is null || envelope.Data is null)
        {
            var message = envelope?.Message ?? "Sunucuya ulaşılamıyor.";
            using var document = JsonDocument.Parse(text);
            if (document.RootElement.TryGetProperty("errors", out var errors) && errors.ValueKind == JsonValueKind.Object)
            {
                var labels = new Dictionary<string, string>
                {
                    ["firstName"] = "Ad: en az 2 karakter", ["lastName"] = "Soyad: en az 2 karakter",
                    ["email"] = "E-posta: geçerli bir adres girin", ["phone"] = "Telefon: 05XXXXXXXXX biçiminde girin",
                    ["password"] = "Geçici şifre: en az 12 karakter", ["department"] = "Müdürlük: listeden seçin veya boş bırakın",
                    ["neighborhood"] = "Mahalle: mahalle adını girin", ["role"] = "Rol: listeden seçim yapın",
                };
                message += "\n" + string.Join("\n", errors.EnumerateObject().Select(field => labels.GetValueOrDefault(field.Name, field.Name + ": alanı kontrol edin")));
            }
            throw new ApiException(message, envelope?.Code);
        }
        return envelope.Data;
    }
}

public sealed class ApiException(string message, string? code = null) : InvalidOperationException(message)
{
    public string? Code { get; } = code;
}
