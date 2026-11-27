using System.Text.Json.Serialization;

namespace AkilliBayatAdmin.Models;

public sealed class SearchResultDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    public string Kind { get; set; } = "";
    public string Number { get; set; } = "";
    public string Title { get; set; } = "";
    public string Neighborhood { get; set; } = "";
    public string DepartmentName { get; set; } = "";
    public string CitizenName { get; set; } = "";
    public string Status { get; set; } = "";
    public string Priority { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public string KindLabel => Kind == "request" ? "Vatandaş Talebi" : OperationLabels.Kind(Kind);
    public string StatusLabel => Kind == "request" ? new MunicipalityRequestDto { Status = Status }.StatusDisplay : OperationLabels.Status(Status);
    public string PriorityLabel => Priority switch { "critical" => "Kritik", "high" => "Yüksek", "low" => "Düşük", _ => "Normal" };
    public string CreatedLabel => CreatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
}

public sealed class SearchPageDto
{
    public List<SearchResultDto> Items { get; set; } = [];
    public int Total { get; set; }
    public int Page { get; set; }
    public int Pages { get; set; }
}
