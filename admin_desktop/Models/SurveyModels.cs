using System.Text.Json.Serialization;
namespace AkilliBayatAdmin.Models;
public sealed class SurveyResultsDto
{
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("participants")] public int Participants { get; set; }
    [JsonPropertyName("page")] public int Page { get; set; }
    [JsonPropertyName("pages")] public int Pages { get; set; }
    [JsonPropertyName("explanation")] public string Explanation { get; set; } = "";
    [JsonPropertyName("questions")] public List<SurveyQuestionResult> Questions { get; set; } = [];
    [JsonPropertyName("responses")] public List<SurveyPersonResponse> Responses { get; set; } = [];
}
public sealed class SurveyQuestionResult
{
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("answeredCount")] public int AnsweredCount { get; set; }
    [JsonPropertyName("invalidCount")] public int InvalidCount { get; set; }
    [JsonPropertyName("options")] public List<SurveyOptionResult> Options { get; set; } = [];
    public string CountLabel => $"{AnsweredCount:N0} geçerli cevap · {InvalidCount:N0} boş / eski şemayla uyumsuz cevap";
}
public sealed class SurveyOptionResult
{
    [JsonPropertyName("label")] public string Label { get; set; } = "";
    [JsonPropertyName("count")] public int Count { get; set; }
    [JsonPropertyName("percentage")] public double Percentage { get; set; }
    public string PercentageLabel => $"%{Percentage:0.##} · {Count:N0} kişi";
}
public sealed class SurveyPersonResponse
{
    [JsonPropertyName("citizenName")] public string CitizenName { get; set; } = "";
    [JsonPropertyName("neighborhood")] public string Neighborhood { get; set; } = "";
    [JsonPropertyName("createdAt")] public DateTime CreatedAt { get; set; }
    [JsonPropertyName("answerText")] public string AnswerText { get; set; } = "";
    public string DateLabel => CreatedAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
}
