using System.Net.Http;
using System.Text.Json;
using System.IO;
using System.Net.Http.Headers;
using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.Services;
public sealed partial class ApiClient
{
    public Task<List<Views.RolePolicyDto>> RolePoliciesAsync() => GetAuthorizedAsync<List<Views.RolePolicyDto>>("admin/role-policies");
    public Task<Views.RolePolicyDto> SaveRolePolicyAsync(string role, List<string> permissions, string reason) => SendAuthorizedAsync<Views.RolePolicyDto>(HttpMethod.Put, "admin/role-policies/" + Uri.EscapeDataString(role), new { permissions, reason, confirmed = true });
    public Task<List<FileMetadataDto>> OperationAttachmentsAsync(string id) => GetAuthorizedAsync<List<FileMetadataDto>>("admin/operations/records/" + Uri.EscapeDataString(id) + "/attachments");
    public async Task<FileMetadataDto> UploadOperationAttachmentAsync(string id, string path)
    {
        var info = new FileInfo(path); if (!info.Exists || info.Length > 10 * 1024 * 1024) throw new InvalidOperationException("Dosya mevcut olmalı ve 10 MB sınırını aşmamalı.");
        var extension = info.Extension.ToLowerInvariant(); if (extension is not (".jpg" or ".jpeg" or ".png" or ".pdf")) throw new InvalidOperationException("Yalnız JPG, PNG veya PDF yükleyin.");
        using var response = await SendAuthorizedRawAsync(HttpMethod.Post, "admin/operations/records/" + Uri.EscapeDataString(id) + "/attachments", () =>
        {
            var form = new MultipartFormDataContent(); var stream = new StreamContent(File.OpenRead(path));
            stream.Headers.ContentType = new MediaTypeHeaderValue(extension == ".pdf" ? "application/pdf" : extension == ".png" ? "image/png" : "image/jpeg"); form.Add(stream, "file", info.Name); return form;
        });
        return await ReadAsync<FileMetadataDto>(response);
    }
    public async Task<JsonElement> FieldMapAsync() => (await GetAuthorizedAsync<System.Text.Json.Nodes.JsonObject>("admin/field-map")).Deserialize<JsonElement>();
    public Task<object> SaveMapRegionAsync(string name, double[][] coordinates) => SendAuthorizedAsync<object>(HttpMethod.Post, "admin/field-map/regions", new { name, coordinates });
    public Task<object> ArchiveMapRegionAsync(string id) => SendAuthorizedAsync<object>(HttpMethod.Delete, "admin/field-map/regions/" + Uri.EscapeDataString(id), null);
    public Task<OperationPage> OperationsAsync(string query) => GetAuthorizedAsync<OperationPage>("admin/operations/records?" + query);
    public Task<OperationOptions> OperationOptionsAsync() => GetAuthorizedAsync<OperationOptions>("admin/operations/options");
    public Task<OperationRecordDto> OperationAsync(string id) => GetAuthorizedAsync<OperationRecordDto>("admin/operations/records/" + Uri.EscapeDataString(id));
    public Task<OperationRecordDto> SaveOperationAsync(string? id, object payload) => SendAuthorizedAsync<OperationRecordDto>(id is null ? HttpMethod.Post : HttpMethod.Patch, "admin/operations/records" + (id is null ? "" : "/" + Uri.EscapeDataString(id)), payload);
    public Task<OperationRecordDto> OperationActionAsync(string id, object payload) => SendAuthorizedAsync<OperationRecordDto>(HttpMethod.Post, "admin/operations/records/" + Uri.EscapeDataString(id) + "/actions", payload);
    public Task<object> ReauthenticateAsync(string password) => SendAuthorizedAsync<object>(HttpMethod.Post, "auth/reauthenticate", new { password });
    public async Task<byte[]> ExportOperationsAsync(string query)
    {
        using var response = await SendAuthorizedRawAsync(HttpMethod.Get, "admin/operations/export.csv?" + query, () => null);
        if (!response.IsSuccessStatusCode) await ReadAsync<object>(response);
        return await response.Content.ReadAsByteArrayAsync();
    }
    public async Task VerifyDemoEndpointAsync()
    {
        if (!ClientSecurityPolicy.IsDemo) return;
        EnsureConfigured(); using var response = await _http.GetAsync("health");
        var health = await ReadAsync<ApiHealth>(response);
        if (!health.Demo) throw new InvalidOperationException("Bu sunucu izole DEMO sunucusu değil. Gerçek ortama giriş engellendi.");
    }
}
