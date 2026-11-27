using AkilliBayatAdmin.Models;
using System.Net.Http;
namespace AkilliBayatAdmin.Services;
public sealed partial class ApiClient
{
    public Task<InboxPageDto> InboxAsync(int page = 1, bool unreadOnly = false) =>
        GetAuthorizedAsync<InboxPageDto>($"admin/inbox?page={page}&limit=20&unreadOnly={unreadOnly.ToString().ToLowerInvariant()}");
    public Task<object> MarkInboxReadAsync(IEnumerable<string> ids) =>
        SendAuthorizedAsync<object>(HttpMethod.Post, "admin/inbox/read", new { ids = ids.ToArray() });
}
