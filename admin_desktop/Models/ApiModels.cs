using System.Text.Json.Serialization;

namespace AkilliBayatAdmin.Models;

public sealed class ApiEnvelope<T>
{
    [JsonPropertyName("success")] public bool Success { get; set; }
    [JsonPropertyName("data")] public T? Data { get; set; }
    [JsonPropertyName("message")] public string? Message { get; set; }
    [JsonPropertyName("code")] public string? Code { get; set; }
}

public sealed class LoginResult
{
    [JsonPropertyName("mfaRequired")] public bool MfaRequired { get; set; }
    [JsonPropertyName("challengeToken")] public string ChallengeToken { get; set; } = "";
    [JsonPropertyName("expiresIn")] public int ExpiresIn { get; set; }
    [JsonPropertyName("recoveryCodes")] public List<string> RecoveryCodes { get; set; } = [];
    [JsonPropertyName("accessToken")] public string AccessToken { get; set; } = "";
    [JsonPropertyName("refreshToken")] public string RefreshToken { get; set; } = "";
    [JsonPropertyName("user")] public AdminUser User { get; set; } = new();
}

public sealed class AdminUser
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("firstName")] public string FirstName { get; set; } = "";
    [JsonPropertyName("lastName")] public string LastName { get; set; } = "";
    [JsonPropertyName("role")] public string Role { get; set; } = "";
    [JsonPropertyName("email")] public string Email { get; set; } = "";
    [JsonPropertyName("phone")] public string Phone { get; set; } = "";
    [JsonPropertyName("address")] public string Address { get; set; } = "";
    [JsonPropertyName("neighborhood")] public string Neighborhood { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
    [JsonPropertyName("lastLoginAt")] public DateTime? LastLoginAt { get; set; }
    [JsonPropertyName("isActive")] public bool IsActive { get; set; }
    [JsonPropertyName("department")] public DepartmentDto? Department { get; set; }
    [JsonPropertyName("managedDepartments")] public List<string> ManagedDepartments { get; set; } = [];
    [JsonPropertyName("mustChangePassword")] public bool MustChangePassword { get; set; }
    [JsonPropertyName("mfaEnrollmentRequired")] public bool MfaEnrollmentRequired { get; set; }
    [JsonPropertyName("permissions")] public List<string> Permissions { get; set; } = [];
    public string FullName => $"{FirstName} {LastName}";
    public string DepartmentName => Department?.Name ?? "Atanmadı";
    public string Initials => $"{FirstName.FirstOrDefault()}{LastName.FirstOrDefault()}".ToUpperInvariant();
    public string RoleDisplay => Role switch
    {
        "superAdmin" => "Süper Yönetici", "president" => "Belediye Başkanı",
        "vicePresident" => "Başkan Yardımcısı", "manager" => "Müdür",
        "staff" => "Personel", "mukhtar" => "Muhtar", "receptionist" => "Danışma Personeli", "registry" => "Evrak Kayıt Personeli", "readOnly" => "Salt Okunur", "auditor" => "Denetçi", "citizen" => "Vatandaş", _ => Role
    };
}

public sealed class SecurityStateDto
{
    [JsonPropertyName("mfaEnabled")] public bool MfaEnabled { get; set; }
    [JsonPropertyName("mfaRequired")] public bool MfaRequired { get; set; }
    [JsonPropertyName("mustChangePassword")] public bool MustChangePassword { get; set; }
}
public sealed class MunicipalitySettingsDto
{
    [JsonPropertyName("municipalityName")] public string MunicipalityName { get; set; } = "";
    [JsonPropertyName("contact")] public MunicipalityContactDto Contact { get; set; } = new();
    [JsonPropertyName("categories")] public List<SettingCategoryDto> Categories { get; set; } = [];
    [JsonPropertyName("appearance")] public AppearanceSettingsDto Appearance { get; set; } = new();
    [JsonPropertyName("retentionDays")] public int RetentionDays { get; set; } = 365;
}
public sealed class MunicipalityContactDto
{
    [JsonPropertyName("phone")] public string Phone { get; set; } = "";
    [JsonPropertyName("email")] public string Email { get; set; } = "";
    [JsonPropertyName("address")] public string Address { get; set; } = "";
}
public sealed class SettingCategoryDto
{
    [JsonPropertyName("key")] public string Key { get; set; } = "";
    [JsonPropertyName("label")] public string Label { get; set; } = "";
}
public sealed class AppearanceSettingsDto
{
    [JsonPropertyName("defaultTheme")] public string DefaultTheme { get; set; } = "system";
    [JsonPropertyName("pageSize")] public int PageSize { get; set; } = 25;
}
public sealed class FileMetadataDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("originalName")] public string OriginalName { get; set; } = "";
    [JsonPropertyName("mimeType")] public string MimeType { get; set; } = "";
    [JsonPropertyName("size")] public long Size { get; set; }
    [JsonPropertyName("scanStatus")] public string ScanStatus { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
    public string ScanLabel => ScanStatus switch { "clean" => "Güvenlik kontrolü tamamlandı", "infected" => "Güvenlik riski — engellendi", _ => "Güvenlik taraması bekliyor" };
}
public sealed class MfaEnrollmentDto
{
    [JsonPropertyName("secret")] public string Secret { get; set; } = "";
    [JsonPropertyName("otpauthUrl")] public string OtpAuthUrl { get; set; } = "";
}
public sealed class SessionDto
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("device")] public string Device { get; set; } = "";
    [JsonPropertyName("ipAddress")] public string IpAddress { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
    [JsonPropertyName("lastUsedAt")] public DateTime? LastUsedAt { get; set; }
    [JsonPropertyName("expiresAt")] public DateTime ExpiresAt { get; set; }
    [JsonPropertyName("current")] public bool Current { get; set; }
    public string SessionLabel => Current ? "Bu cihaz" : Device;
}

public sealed class DashboardData
{
    [JsonPropertyName("total")] public int Total { get; set; }
    [JsonPropertyName("activeStaff")] public int ActiveStaff { get; set; }
    [JsonPropertyName("byStatus")] public List<CountRow> ByStatus { get; set; } = [];
    [JsonPropertyName("byCategory")] public List<CountRow> ByCategory { get; set; } = [];
    [JsonPropertyName("byNeighborhood")] public List<CountRow> ByNeighborhood { get; set; } = [];
    [JsonPropertyName("trend")] public List<CountRow> Trend { get; set; } = [];
    [JsonPropertyName("critical")] public int Critical { get; set; }
    [JsonPropertyName("averageResolutionHours")] public double? AverageResolutionHours { get; set; }
    [JsonPropertyName("recentRequests")] public List<MunicipalityRequestDto> RecentRequests { get; set; } = [];
    [JsonPropertyName("recentActivities")] public List<DashboardActivityDto> RecentActivities { get; set; } = [];
}
public sealed class DashboardActivityDto
{
    [JsonPropertyName("time")] public string Time { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("detail")] public string Detail { get; set; } = "";
}

public sealed class CountRow
{
    [JsonPropertyName("_id")] public string Key { get; set; } = "";
    [JsonPropertyName("count")] public int Count { get; set; }
}

public sealed class MunicipalityRequestDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("trackingNumber")] public string TrackingNumber { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("category")] public string Category { get; set; } = "";
    [JsonPropertyName("neighborhood")] public string Neighborhood { get; set; } = "";
    [JsonPropertyName("urgency")] public string Urgency { get; set; } = "";
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
    [JsonPropertyName("updatedAt")] public DateTime UpdatedAt { get; set; }
    [JsonPropertyName("description")] public string Description { get; set; } = "";
    [JsonPropertyName("address")] public string Address { get; set; } = "";
    [JsonPropertyName("department")] public DepartmentDto? Department { get; set; }
    [JsonPropertyName("citizen")] public UserSummaryDto? Citizen { get; set; }
    [JsonPropertyName("assignedStaff")] public UserSummaryDto? AssignedStaff { get; set; }
    [JsonPropertyName("history")] public List<RequestHistoryDto> History { get; set; } = [];
    public string DepartmentName => Department?.Name ?? "Atanmadı";
    public string CitizenName => Citizen?.FullName ?? "Vatandaş";
    public string AssignedStaffName => AssignedStaff?.FullName ?? "Atanmadı";
    public string CreatedDisplay => CreatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
    public string UpdatedDisplay => UpdatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
    public string StatusDisplay => Status switch
    {
        "received" => "Alındı", "underReview" => "İnceleniyor",
        "forwarded" => "Müdürlüğe Yönlendirildi", "assigned" => "Personel Atandı",
        "inProgress" => "İşlem Devam Ediyor", "completed" => "Tamamlandı",
        "needsInfo" => "Ek Bilgi Bekleniyor", "resolved" => "Çözüm Sağlandı",
        "rejected" => "Reddedildi", "cancelled" => "İptal Edildi", _ => Status
    };
    public string CategoryDisplay => Category switch
    {
        "waterFault" => "Su Arızası", "sewage" => "Kanalizasyon",
        "roadDamage" => "Yol Bozukluğu", "sidewalkIssue" => "Kaldırım",
        "garbageNotCollected" => "Toplanmayan Çöp",
        "streetlightFault" => "Sokak Aydınlatması", "parks" => "Park ve Bahçeler",
        "signage" => "Tabela", "strayAnimal" => "Sahipsiz Hayvan",
        "injuredAnimal" => "Yaralı Hayvan", "snowRemoval" => "Kar Temizleme",
        "cleaning" => "Temizlik", "other" => "Diğer", _ => Category
    };
    public string UrgencyDisplay => Urgency switch
    {
        "low" => "Düşük", "medium" => "Normal", "high" => "Yüksek",
        "critical" => "Acil", _ => Urgency
    };
}

public sealed class UserSummaryDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("firstName")] public string FirstName { get; set; } = "";
    [JsonPropertyName("lastName")] public string LastName { get; set; } = "";
    [JsonPropertyName("phone")] public string Phone { get; set; } = "";
    public string FullName => $"{FirstName} {LastName}".Trim();
}

public sealed class RequestHistoryDto
{
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("note")] public string Note { get; set; } = "";
    [JsonPropertyName("changedAt")] public DateTime ChangedAt { get; set; }
}

public sealed class DepartmentDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("code")] public string Code { get; set; } = "";
    [JsonPropertyName("isActive")] public bool IsActive { get; set; }
    public override string ToString() => Name;
}

public sealed class StreetDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("isActive")] public bool IsActive { get; set; }
}

public sealed class NeighborhoodDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("district")] public string District { get; set; } = "Bayat";
    [JsonPropertyName("city")] public string City { get; set; } = "Çorum";
    [JsonPropertyName("isActive")] public bool IsActive { get; set; }
    [JsonPropertyName("streets")] public List<StreetDto> Streets { get; set; } = [];
    public string LocationDisplay => $"{District} / {City}";
    public string StreetSummary => Streets.Count == 0 ? "Henüz sokak eklenmemiş" : $"{Streets.Count} sokak";
}

public sealed class UpdateInfo
{
    [JsonPropertyName("version")] public string Version { get; set; } = "";
    [JsonPropertyName("downloadUrl")] public string DownloadUrl { get; set; } = "";
    [JsonPropertyName("fileName")] public string FileName { get; set; } = "";
    [JsonPropertyName("fileSize")] public long FileSize { get; set; }
    [JsonPropertyName("sha256")] public string Sha256 { get; set; } = "";
    [JsonPropertyName("releaseNotes")] public string ReleaseNotes { get; set; } = "";
    [JsonPropertyName("releasePageUrl")] public string ReleasePageUrl { get; set; } = "";
    [JsonPropertyName("mandatory")] public bool Mandatory { get; set; }
}

public sealed class ContentItemDto
{
    public bool IsSurvey => Type == "survey";
    [JsonPropertyName("source")] public ContentSourceDto? Source { get; set; }
    public bool HasSource => !string.IsNullOrWhiteSpace(Source?.Url);
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("type")] public string Type { get; set; } = "announcement";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("summary")] public string Summary { get; set; } = "";
    [JsonPropertyName("body")] public string Body { get; set; } = "";
    [JsonPropertyName("category")] public string Category { get; set; } = "";
    [JsonPropertyName("status")] public string Status { get; set; } = "draft";
    [JsonPropertyName("isCritical")] public bool IsCritical { get; set; }
    [JsonPropertyName("publishAt")] public DateTime? PublishAt { get; set; }
    [JsonPropertyName("expiresAt")] public DateTime? ExpiresAt { get; set; }
    [JsonPropertyName("viewCount")] public int ViewCount { get; set; }
    [JsonPropertyName("details")] public System.Text.Json.Nodes.JsonObject Details { get; set; } = new();
    [JsonPropertyName("startAt")] public DateTime? StartAt { get; set; }
    [JsonPropertyName("endAt")] public DateTime? EndAt { get; set; }
    public string TypeDisplay => Type switch
    {
        "announcement" => "Duyuru", "news" => "Haber", "event" => "Etkinlik",
        "emergency" => "Acil Durum", "agriculture" => "Tarım", "tourism" => "Turizm",
        "pharmacy" => "Nöbetçi Eczane", "streetAnimal" => "Sokak Hayvanı",
        "adoption" => "Sahiplendirme", "feedingPoint" => "Mama Noktası",
        "assemblyArea" => "Toplanma Alanı", "survey" => "Anket", _ => "Hizmet"
    };
    public string StatusDisplay => Status switch
    {
        "published" => "Yayında", "scheduled" => "Planlanmış",
        "archived" => "Arşivlendi", _ => "Taslak"
    };
    public string PublishDateDisplay => PublishAt?.ToLocalTime().ToString("dd.MM.yyyy HH:mm") ?? "—";
    public string ExpiryDateDisplay => ExpiresAt?.ToLocalTime().ToString("dd.MM.yyyy HH:mm") ?? "—";
    public string MetricDisplay => $"{ViewCount:N0} görüntülenme";
}

public sealed class ContentSourceDto
{
    [JsonPropertyName("provider")] public string Provider { get; set; } = "";
    [JsonPropertyName("url")] public string Url { get; set; } = "";
    [JsonPropertyName("fetchedAt")] public DateTime? FetchedAt { get; set; }
}

public sealed class OfficialResourceDto
{
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("category")] public string Category { get; set; } = "";
    [JsonPropertyName("url")] public string Url { get; set; } = "";
}

public sealed class MunicipalityInfoDto
{
    [JsonPropertyName("name")] public string Name { get; set; } = "Çorum Bayat Belediyesi";
    [JsonPropertyName("website")] public string Website { get; set; } = "";
    [JsonPropertyName("mayorName")] public string MayorName { get; set; } = "";
    [JsonPropertyName("address")] public string Address { get; set; } = "";
    [JsonPropertyName("phone")] public string Phone { get; set; } = "";
    [JsonPropertyName("fax")] public string Fax { get; set; } = "";
    [JsonPropertyName("email")] public string Email { get; set; } = "";
    [JsonPropertyName("syncedAt")] public DateTime? SyncedAt { get; set; }
    [JsonPropertyName("counts")] public Dictionary<string, int> Counts { get; set; } = [];
    [JsonPropertyName("resources")] public List<OfficialResourceDto> Resources { get; set; } = [];
    public string SyncDisplay => SyncedAt?.ToLocalTime().ToString("dd.MM.yyyy HH:mm") ?? "Henüz güncellenmedi";
    public string ContentSummary => $"Haber: {Counts.GetValueOrDefault("news")}  ·  Duyuru: {Counts.GetValueOrDefault("announcement")}  ·  Etkinlik: {Counts.GetValueOrDefault("event")}  ·  Hizmet: {Counts.GetValueOrDefault("service")}  ·  Kent rehberi: {Counts.GetValueOrDefault("tourism")}";
}

public sealed class WebsiteSyncResultDto
{
    [JsonPropertyName("created")] public int Created { get; set; }
    [JsonPropertyName("updated")] public int Updated { get; set; }
    [JsonPropertyName("preserved")] public int Preserved { get; set; }
    [JsonPropertyName("warnings")] public List<string> Warnings { get; set; } = [];
}

public sealed class NotificationCampaignDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("message")] public string Message { get; set; } = "";
    [JsonPropertyName("target")] public string Target { get; set; } = "all";
    [JsonPropertyName("status")] public string Status { get; set; } = "scheduled";
    [JsonPropertyName("scheduledAt")] public DateTime ScheduledAt { get; set; }
    [JsonPropertyName("isCritical")] public bool IsCritical { get; set; }
}

public sealed class ReportSummaryDto
{
    [JsonPropertyName("requestTotal")] public int RequestTotal { get; set; }
    [JsonPropertyName("citizenTotal")] public int CitizenTotal { get; set; }
    [JsonPropertyName("contentTotal")] public int ContentTotal { get; set; }
    [JsonPropertyName("surveyResponses")] public int SurveyResponses { get; set; }
    [JsonPropertyName("byStatus")] public List<CountRow> ByStatus { get; set; } = [];
    [JsonPropertyName("byNeighborhood")] public List<CountRow> ByNeighborhood { get; set; } = [];
}

public sealed class AuditLogDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    [JsonPropertyName("actor")] public AdminUser? Actor { get; set; }
    [JsonPropertyName("action")] public string Action { get; set; } = "";
    [JsonPropertyName("resourceType")] public string ResourceType { get; set; } = "";
    [JsonPropertyName("ipAddress")] public string IpAddress { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
}
