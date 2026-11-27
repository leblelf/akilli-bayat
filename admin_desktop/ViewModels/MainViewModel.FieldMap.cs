using System.Text.Json;
namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    public Task<JsonElement> GetFieldMapAsync() => _api.FieldMapAsync();
    public Task<object> SaveMapRegionAsync(string name, double[][] coordinates) => _api.SaveMapRegionAsync(name, coordinates);
    public Task<object> ArchiveMapRegionAsync(string id) => _api.ArchiveMapRegionAsync(id);
    public async Task OpenMapRequestAsync(string id)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(id, "^[a-fA-F0-9]{24}$")) return;
        var item = await _api.RequestAsync(id); NavigateUi("requests"); await OpenRequestDetailAsync(item);
    }
}
