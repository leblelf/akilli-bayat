using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.Services;
public sealed partial class ApiClient
{
    public Task<SearchPageDto> GlobalSearchAsync(string query) => GetAuthorizedAsync<SearchPageDto>("admin/search?" + query);
}
