using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.Services;
public sealed partial class ApiClient
{
    public Task<SurveyResultsDto> SurveyResultsAsync(string id, int page, string search, string neighborhood) =>
        GetAuthorizedAsync<SurveyResultsDto>($"admin/content/{Uri.EscapeDataString(id)}/survey-results?page={page}&limit=20&search={Uri.EscapeDataString(search)}" +
            (string.IsNullOrWhiteSpace(neighborhood) ? "" : $"&neighborhood={Uri.EscapeDataString(neighborhood.Trim())}"));
}
