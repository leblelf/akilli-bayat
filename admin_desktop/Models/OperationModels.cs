using System.Text.Json;
using System.Text.Json.Serialization;

namespace AkilliBayatAdmin.Models;

public static class OperationLabels
{
    public static string Kind(string key) => key switch { "application" => "Vatandaş Başvuruları", "incoming" => "Gelen Evrak", "outgoing" => "Giden Evrak", "task" => "İş Görevleri", "animal" => "Hayvan Kayıtları", "veterinary" => "Veteriner İşlemleri", "agriculture" => "Tarım Hizmetleri", "tourism" => "Turizm Kayıtları", _ => "Belediye İşlemleri" };
    public static string Status(string key) => key switch { "draft" => "Taslak / Bekleyen", "pending" => "Onay Bekliyor", "inProgress" => "İşlemde", "completed" => "Tamamlandı", "rejected" => "Reddedildi", "archived" => "Arşivlendi", "approved" => "Onaylandı", _ => key };
    public static string Action(string key) => key switch { "created" => "Kayıt oluşturuldu", "updated" => "Kayıt düzenlendi", "submit" => "Onaya gönderildi", "approve" => "Onay verildi", "reject" => "Reddedildi", "assign" => "Görevlendirme yapıldı", "start" => "İşlem başlatıldı", "complete" => "Tamamlandı", "archive" => "Arşivlendi", "note" => "Not eklendi", _ => key };
    public static string Field(string key) => key switch { "applicant" => "Başvuran kayıt kimliği", "subject" => "Konu", "channel" => "Başvuru kanalı", "correspondent" => "Gönderen / Alıcı", "externalNumber" => "Dış evrak numarası", "documentDate" => "Evrak tarihi", "confidentiality" => "Gizlilik", "workType" => "İş türü", "requestId" => "İlişkili talep kimliği", "estimatedHours" => "Tahmini saat", "species" => "Tür", "sex" => "Cinsiyet", "health" => "Sağlık durumu", "tag" => "Küpe numarası", "adoption" => "Sahiplendirme", "animalId" => "Hayvan kayıt kimliği", "procedure" => "İşlem", "performedAt" => "İşlem tarihi", "outcome" => "Sonuç", "serviceType" => "Hizmet türü", "crop" => "Ürün", "hectares" => "Alan (hektar)", "supportAmount" => "Destek tutarı (TL)", "category" => "Kategori", "latitude" => "Enlem", "longitude" => "Boylam", "visitingHours" => "Ziyaret saatleri", "accessible" => "Erişilebilir", _ => key };
    public static string Value(string value) => value switch { "desk" => "Danışma", "phone" => "Telefon", "online" => "Çevrim içi", "normal" => "Normal", "restricted" => "Kısıtlı", "cat" => "Kedi", "dog" => "Köpek", "other" => "Diğer", "female" => "Dişi", "male" => "Erkek", "unknown" => "Bilinmiyor", "care" => "Bakımda", "available" => "Sahiplendirilebilir", "adopted" => "Sahiplendirildi", "released" => "Bırakıldı", "examination" => "Muayene", "vaccination" => "Aşılama", "sterilization" => "Kısırlaştırma", "treatment" => "Tedavi", "consultation" => "Danışmanlık", "grant" => "Destek", "irrigation" => "Sulama", "inspection" => "Denetim", "nature" => "Doğa", "history" => "Tarih", "culture" => "Kültür", "True" or "true" => "Evet", "False" or "false" => "Hayır", _ => value };
}
public sealed class OperationPerson
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    public string FirstName { get; set; } = ""; public string LastName { get; set; } = "";
    public string Role { get; set; } = ""; public string? Department { get; set; }
    public List<string> ManagedDepartments { get; set; } = [];
    public string Name => $"{FirstName} {LastName}".Trim();
}
public sealed class OperationRecordDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    public string Number { get; set; } = ""; public string Kind { get; set; } = "";
    public string Title { get; set; } = ""; public string Description { get; set; } = "";
    public string Status { get; set; } = "draft"; public string Priority { get; set; } = "normal";
    public string Neighborhood { get; set; } = ""; public int Revision { get; set; }
    public DepartmentDto? Department { get; set; } public OperationPerson? AssignedStaff { get; set; }
    public OperationPerson? CreatedBy { get; set; } public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; } public DateTime? DueAt { get; set; }
    public Dictionary<string, JsonElement> Details { get; set; } = [];
    public List<OperationApproval> Approvals { get; set; } = [];
    public List<OperationHistory> History { get; set; } = [];
    public string StatusLabel => OperationLabels.Status(Status);
    public string PriorityLabel => Priority switch { "critical" => "Kritik", "high" => "Yüksek", _ => "Normal" };
    public string CreatedLabel => CreatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
    public string DueLabel => DueAt?.ToLocalTime().ToString("dd.MM.yyyy") ?? "Belirlenmedi";
    public string DepartmentName => Department?.Name ?? "—";
    public string AssigneeName => AssignedStaff?.Name ?? "Atanmadı";
    public string DetailsText => string.Join("\n", Details.Select(item => $"{OperationLabels.Field(item.Key)}: {OperationLabels.Value(item.Value.ToString())}"));
}
public sealed class OperationApproval
{
    public OperationPerson? Approver { get; set; } public string Label { get; set; } = "";
    public string Status { get; set; } = "pending"; public string Note { get; set; } = "";
    public DateTime? At { get; set; }
    public string Display => $"{Approver?.Name} · {OperationLabels.Status(Status)}";
}
public sealed class OperationHistory
{
    public OperationPerson? Actor { get; set; } public string Action { get; set; } = "";
    public string Note { get; set; } = ""; public DateTime At { get; set; }
    public string Display => $"{At.ToLocalTime():dd.MM HH:mm} · {OperationLabels.Action(Action)}\n{Actor?.Name}";
}
public sealed class OperationPage
{
    public List<OperationRecordDto> Items { get; set; } = []; public int Total { get; set; }
    public int Page { get; set; } public int Pages { get; set; } public List<CountRow> Groups { get; set; } = [];
}
public sealed class OperationOptions
{
    public List<DepartmentDto> Departments { get; set; } = []; public List<OperationPerson> Staff { get; set; } = [];
    public List<OperationPerson> Approvers { get; set; } = []; public List<OperationPerson> Citizens { get; set; } = [];
    public List<OperationAnimal> Animals { get; set; } = [];
}
public sealed class OperationAnimal
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    public string Number { get; set; } = ""; public string Title { get; set; } = ""; public string Department { get; set; } = "";
    public string Label => $"{Number} · {Title}";
}
public sealed class ApiHealth { public bool Demo { get; set; } public string Version { get; set; } = ""; }
