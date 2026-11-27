using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
namespace AkilliBayatAdmin.Models;
public sealed class InboxItemDto
{
    [JsonPropertyName("_id")] public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public string LinkedPage { get; set; } = "";
    public bool IsCritical { get; set; }
    public bool IsRead { get; set; }
    public DateTime ScheduledAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public string ReadLabel => IsRead ? "Okundu" : "Okunmadı";
    public string DateLabel => ScheduledAt.ToLocalTime().ToString("dd.MM.yyyy HH:mm");
    public bool CanMarkRead => !IsRead;
    public bool CanOpenRelated => Regex.IsMatch(LinkedPage, "^(operations|requests)/[a-fA-F0-9]{24}$");
}
public sealed class InboxPageDto
{
    public List<InboxItemDto> Items { get; set; } = [];
    public int Total { get; set; }
    public int Page { get; set; }
    public int Pages { get; set; }
    public int UnreadCount { get; set; }
}
