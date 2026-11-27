using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    private int _surveyGeneration, _surveyPage = 1;
    private string _surveyId = "";
    [ObservableProperty] private bool surveyResultsOpen;
    [ObservableProperty] private bool surveyResultsBusy;
    [ObservableProperty] private SurveyResultsDto? surveyResults;
    [ObservableProperty] private string surveySearch = "";
    [ObservableProperty] private string surveyNeighborhood = "";
    [ObservableProperty] private string surveyMessage = "";
    public string SurveyPageLabel => SurveyResults is null ? "" : $"Sayfa {SurveyResults.Page} / {SurveyResults.Pages} · {SurveyResults.Participants:N0} katılımcı";
    partial void OnSurveyResultsChanged(SurveyResultsDto? value) => OnPropertyChanged(nameof(SurveyPageLabel));
    [RelayCommand] private async Task OpenSurveyResultsAsync(ContentItemDto? item)
    {
        if (item?.IsSurvey != true) return;
        ClearSurveyResults(); _surveyId = item.Id; SurveyResultsOpen = true; await RefreshSurveyResultsAsync();
    }
    [RelayCommand] private async Task ApplySurveyFilterAsync() { _surveyPage = 1; await RefreshSurveyResultsAsync(); }
    [RelayCommand] private async Task ResetSurveyFilterAsync() { SurveySearch = SurveyNeighborhood = ""; _surveyPage = 1; await RefreshSurveyResultsAsync(); }
    [RelayCommand] private async Task PreviousSurveyPageAsync() { if (_surveyPage > 1) { _surveyPage--; await RefreshSurveyResultsAsync(); } }
    [RelayCommand] private async Task NextSurveyPageAsync() { if (_surveyPage < SurveyResults?.Pages) { _surveyPage++; await RefreshSurveyResultsAsync(); } }
    [RelayCommand] private async Task RefreshSurveyResultsAsync()
    {
        if (string.IsNullOrEmpty(_surveyId) || !IsLoggedIn) return;
        var generation = ++_surveyGeneration; var userId = _user?.Id;
        try
        {
            SurveyResultsBusy = true; SurveyMessage = "Sonuçlar yükleniyor…";
            var result = await _api.SurveyResultsAsync(_surveyId, _surveyPage, SurveySearch.Trim(), SurveyNeighborhood);
            if (generation != _surveyGeneration || !IsLoggedIn || userId != _user?.Id) return;
            if (_surveyPage > result.Pages) { _surveyPage = result.Pages; await RefreshSurveyResultsAsync(); return; }
            SurveyResults = result; SurveyMessage = result.Participants == 0 ? "Bu filtrelere uygun yanıt bulunmuyor." : result.Explanation;
        }
        catch (Exception error) { if (generation == _surveyGeneration) { SurveyResults = null; SurveyMessage = error.Message; } }
        finally { if (generation == _surveyGeneration) SurveyResultsBusy = false; }
    }
    [RelayCommand] private void CloseSurveyResults() => ClearSurveyResults();
    private void ClearSurveyResults()
    {
        _surveyGeneration++; _surveyId = ""; _surveyPage = 1; SurveyResults = null;
        SurveyResultsOpen = SurveyResultsBusy = false; SurveySearch = SurveyNeighborhood = SurveyMessage = "";
    }
}
