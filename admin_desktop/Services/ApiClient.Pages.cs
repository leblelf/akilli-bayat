using System.Net.Http;
using System.Text.Json;
using AkilliBayatAdmin.Models;

namespace AkilliBayatAdmin.Services;
public sealed class ListPage<T>
{
    public List<T> Items { get; init; } = [];
    public int Total { get; init; }
    public int Pages { get; init; }
}
public sealed partial class ApiClient
{
    public async Task<ListPage<AdminUser>> DirectoryPageAsync(string route, int page, int limit, string search, string active, string sort)
    {
        if (route is not ("users" or "staff" or "citizens")) throw new ArgumentException("Geçersiz dizin.");
        var url = $"admin/{route}?page={page}&limit={limit}&sort={Uri.EscapeDataString(sort)}&search={Uri.EscapeDataString(search.Trim())}";
        if (active.Length > 0) url += "&isActive=" + Uri.EscapeDataString(active);
        using var response = await SendAuthorizedRawAsync(HttpMethod.Get, url, () => null);
        var items = await ReadAsync<List<AdminUser>>(response);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var meta = json.RootElement.GetProperty("meta");
        return new() { Items = items, Total = meta.GetProperty("total").GetInt32(), Pages = meta.GetProperty("pages").GetInt32() };
    }
}
