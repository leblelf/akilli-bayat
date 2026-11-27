using System.Net.Http;
using System.Text.Json;
namespace AkilliBayatAdmin.Services;
public sealed partial class ApiClient
{
    public Task<List<JsonElement>> PlatformListAsync(string resource) => GetAuthorizedAsync<List<JsonElement>>("admin/platform/" + resource);
    public Task<object> PlatformWriteAsync(string resource, object payload, string method = "POST") =>
        SendAuthorizedAsync<object>(new HttpMethod(method), "admin/platform/" + resource, payload);
}
