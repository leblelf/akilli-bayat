using System.Text.Json;
namespace AkilliBayatAdmin.Models;
public sealed class CitizenPlatformRow
{
    public string Id { get; init; } = "";
    public string Title { get; init; } = "";
    public string Person { get; init; } = "";
    public string Date { get; init; } = "";
    public string Status { get; init; } = "";
    public string Detail { get; init; } = "";
    public bool Active { get; init; }
    public JsonElement Raw { get; init; }
}
