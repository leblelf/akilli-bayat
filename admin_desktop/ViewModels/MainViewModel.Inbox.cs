using System.Collections.ObjectModel;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    private int _inboxGeneration, _inboxPages = 1;
    public ObservableCollection<InboxItemDto> InboxItems { get; } = [];
    [ObservableProperty] private bool inboxUnreadOnly;
    [ObservableProperty] private bool inboxBusy;
    [ObservableProperty] private int inboxPageNumber = 1;
    [ObservableProperty] private int unreadInboxCount;
    [ObservableProperty] private string inboxMessage = "";
    [ObservableProperty] private string inboxPageLabel = "";
    public string InboxButtonLabel => UnreadInboxCount > 0 ? $"Bildirimlerim ({UnreadInboxCount})" : "Bildirimlerim";
    public bool InboxEmpty => InboxItems.Count == 0 && !InboxBusy;
    partial void OnUnreadInboxCountChanged(int value) => OnPropertyChanged(nameof(InboxButtonLabel));
    partial void OnInboxBusyChanged(bool value) => OnPropertyChanged(nameof(InboxEmpty));
    [RelayCommand] private async Task RefreshInboxAsync()
    {
        if (!IsLoggedIn || _user is null || _user.MustChangePassword || _user.MfaEnrollmentRequired) return;
        var generation = ++_inboxGeneration; var userId = _user.Id;
        try
        {
            InboxBusy = true; InboxMessage = "Bildirimler yükleniyor…";
            var result = await _api.InboxAsync(InboxPageNumber, InboxUnreadOnly);
            if (generation != _inboxGeneration || !IsLoggedIn || _user?.Id != userId) return;
            _inboxPages = Math.Max(1, result.Pages);
            if (InboxPageNumber > _inboxPages) { InboxPageNumber = _inboxPages; await RefreshInboxAsync(); return; }
            InboxItems.Clear(); foreach (var item in result.Items) InboxItems.Add(item);
            UnreadInboxCount = result.UnreadCount;
            InboxPageLabel = $"{result.Total:N0} bildirim · Sayfa {result.Page} / {_inboxPages}";
            InboxMessage = "Uygulama içi bildirimler gösterilir. Bu liste SMS veya dış push teslimatını doğrulamaz.";
        }
        catch (Exception error) { if (generation == _inboxGeneration) { InboxItems.Clear(); InboxMessage = error.Message; } }
        finally { if (generation == _inboxGeneration) { InboxBusy = false; OnPropertyChanged(nameof(InboxEmpty)); } }
    }
    [RelayCommand] private async Task FilterInboxAsync() { InboxPageNumber = 1; await RefreshInboxAsync(); }
    [RelayCommand] private async Task InboxPreviousAsync() { if (InboxPageNumber > 1) { InboxPageNumber--; await RefreshInboxAsync(); } }
    [RelayCommand] private async Task InboxNextAsync() { if (InboxPageNumber < _inboxPages) { InboxPageNumber++; await RefreshInboxAsync(); } }
    [RelayCommand] private async Task MarkInboxReadAsync(InboxItemDto item) => await MarkInboxIdsAsync([item.Id]);
    [RelayCommand] private async Task MarkInboxPageReadAsync() => await MarkInboxIdsAsync(InboxItems.Where(item => !item.IsRead).Select(item => item.Id).ToArray());
    private async Task MarkInboxIdsAsync(string[] ids)
    {
        if (ids.Length == 0 || !IsLoggedIn) return;
        var generation = _inboxGeneration; var userId = _user?.Id;
        try { await _api.MarkInboxReadAsync(ids); if (generation == _inboxGeneration && IsLoggedIn && _user?.Id == userId) await RefreshInboxAsync(); }
        catch (Exception error) { if (generation == _inboxGeneration) InboxMessage = error.Message; }
    }
    [RelayCommand] private async Task OpenInboxRelatedAsync(InboxItemDto item)
    {
        if (!item.CanOpenRelated || !IsLoggedIn) return;
        var userId = _user?.Id; var generation = _inboxGeneration;
        try
        {
            var parts = item.LinkedPage.Split('/');
            if (parts[0] == "operations")
            {
                var record = await _api.OperationAsync(parts[1]);
                if (generation != _inboxGeneration || !IsLoggedIn || _user?.Id != userId) return;
                NavigateUi("op-" + record.Kind); OperationSearch = record.Number;
                await RefreshOperationsAsync();
                if (IsLoggedIn && _user?.Id == userId && CurrentPageKey == "op-" + record.Kind) SelectedOperation = OperationRecords.FirstOrDefault(row => row.Id == record.Id);
            }
            else
            {
                var record = await _api.RequestAsync(parts[1]);
                if (generation != _inboxGeneration || !IsLoggedIn || _user?.Id != userId) return;
                NavigateUi("requests"); await OpenRequestDetailAsync(record);
            }
        }
        catch (Exception error) { if (generation == _inboxGeneration) InboxMessage = error.Message; }
    }
    private void ClearInbox()
    {
        _inboxGeneration++; InboxItems.Clear(); UnreadInboxCount = 0; InboxPageNumber = 1; _inboxPages = 1;
        InboxUnreadOnly = false; InboxBusy = false; InboxMessage = InboxPageLabel = "";
    }
}
