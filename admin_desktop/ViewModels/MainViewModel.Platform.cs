using System.Collections.ObjectModel;
using System.Text.Json;
using System.Windows;
using AkilliBayatAdmin.Models;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
namespace AkilliBayatAdmin.ViewModels;
public partial class MainViewModel
{
    private int _platformGeneration;
    private string _platformSection = "slots";
    private List<CitizenPlatformRow> _platformAll = [];
    public ObservableCollection<CitizenPlatformRow> PlatformRows { get; } = [];
    public ObservableCollection<DepartmentDto> PlatformDepartments { get; } = [];
    public ObservableCollection<ContentItemDto> PlatformEvents { get; } = [];
    [ObservableProperty] private CitizenPlatformRow? platformSelected;
    [ObservableProperty] private string platformSearch = "";
    [ObservableProperty] private string platformMessage = "";
    [ObservableProperty] private bool platformBusy;
    [ObservableProperty] private bool platformSlotsVisible = true;
    [ObservableProperty] private bool platformPrivacyVisible;
    [ObservableProperty] private bool platformDeliveriesVisible;
    [ObservableProperty] private bool platformPoliciesVisible;
    [ObservableProperty] private string platformTitle = "Vatandaş randevusu";
    [ObservableProperty] private DepartmentDto? platformDepartment;
    [ObservableProperty] private ContentItemDto? platformEvent;
    [ObservableProperty] private bool platformIsEvent;
    [ObservableProperty] private DateTime platformDate = DateTime.Today.AddDays(1);
    [ObservableProperty] private string platformTime = "10:00";
    [ObservableProperty] private int platformCapacity = 1;
    [ObservableProperty] private string platformCheckInToken = "";
    [ObservableProperty] private string platformResponse = "";
    [ObservableProperty] private string platformOpens = "09:00";
    [ObservableProperty] private string platformCloses = "17:00";
    [ObservableProperty] private string platformClosedDates = "";
    [ObservableProperty] private string platformWeekdays = "1,2,3,4,5";
    public bool CanManagePlatform => HasPermission("requests.assign");
    public bool CanManagePrivacy => HasPermission("systemSettings.manage") && HasPermission("citizens.read");
    public bool CanViewDeliveries => HasPermission("systemSettings.manage") && HasPermission("notifications.read");
    partial void OnPlatformSearchChanged(string value) => FilterPlatformRows();
    partial void OnPlatformSelectedChanged(CitizenPlatformRow? value)
    {
        PlatformResponse = "";
        if (!PlatformPoliciesVisible || value is null) return;
        var r = value.Raw; PlatformDepartment = PlatformDepartments.FirstOrDefault(d => d.Id == Field(r,"department"));
        PlatformOpens = Field(r,"opens"); PlatformCloses = Field(r,"closes");
        PlatformClosedDates = r.TryGetProperty("closedDates", out var dates) ? string.Join("\n", dates.EnumerateArray().Select(x=>x.GetString())) : "";
        PlatformWeekdays = r.TryGetProperty("weekdays", out var days) ? string.Join(",", days.EnumerateArray().Select(x=>x.GetInt32())) : "1,2,3,4,5";
    }
    private static string Field(JsonElement r, string key) => r.TryGetProperty(key, out var v) ? v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : v.ToString() : "";
    private static string Person(JsonElement r, string key)
    {
        if(!r.TryGetProperty(key,out var p) || p.ValueKind != JsonValueKind.Object)return "—";
        return (Field(p,"firstName")+" "+Field(p,"lastName")).Trim();
    }
    private void FilterPlatformRows()
    {
        PlatformRows.Clear();
        foreach(var row in _platformAll.Where(r=>string.IsNullOrWhiteSpace(PlatformSearch) || (r.Title+" "+r.Person+" "+r.Status+" "+r.Detail).Contains(PlatformSearch,StringComparison.CurrentCultureIgnoreCase)))PlatformRows.Add(row);
    }
    [RelayCommand] private async Task PlatformTabAsync(string section)
    {
        if(section is not ("slots" or "privacy" or "deliveries" or "policies"))return;
        _platformSection=section; PlatformSlotsVisible=section=="slots"; PlatformPrivacyVisible=section=="privacy";
        PlatformDeliveriesVisible=section=="deliveries"; PlatformPoliciesVisible=section=="policies";
        PlatformSelected=null; PlatformSearch=""; await RefreshPlatformAsync();
    }
    [RelayCommand] private async Task RefreshPlatformAsync()
    {
        if(!IsLoggedIn)return;
        var generation=++_platformGeneration;var userId=_user?.Id;
        try
        {
            PlatformBusy=true;PlatformMessage="Kayıtlar yükleniyor…";
            var records=await _api.PlatformListAsync(_platformSection);
            var departments=await _api.DepartmentsAsync();
            var events=HasPermission("content.read") ? await _api.ContentAsync("event") : [];
            if(generation!=_platformGeneration || !IsLoggedIn || _user?.Id!=userId)return;
            PlatformDepartments.Clear();foreach(var d in departments)PlatformDepartments.Add(d);
            PlatformEvents.Clear();foreach(var e in events)PlatformEvents.Add(e);
            _platformAll=records.Select(r=>
            {
                var detail=Field(r,"explanation"); var person=Person(r,"citizen");
                if(_platformSection=="slots" && r.TryGetProperty("reservations",out var reservations))detail=string.Join("\n",reservations.EnumerateArray().Select(v=>Person(v,"citizen")+" · "+PlatformStatus(Field(v,"state"))));
                if(_platformSection=="deliveries")detail=Field(r,"message")+"\n"+Field(r,"error");
                var title=Field(r,"title") is {Length:>0} t?t:PlatformStatus(Field(r,"kind"));
                if(_platformSection=="policies") { title=PlatformDepartments.FirstOrDefault(d=>d.Id==Field(r,"department"))?.Name??"Müdürlük takvimi";detail=Field(r,"opens")+" – "+Field(r,"closes"); }
                var date=Field(r,_platformSection=="slots"?"startAt":"createdAt");
                return new CitizenPlatformRow { Id=Field(r,"_id"),Title=title, Person=person,
                    Date=DateTime.TryParse(date,out var dt)?dt.ToLocalTime().ToString("dd.MM.yyyy HH:mm"):"—", Detail=detail,
                    Status=_platformSection=="slots"?$"Kontenjan: {Field(r,"capacity")} · {(Field(r,"active")=="True"?"Açık":"Kapalı")}":PlatformStatus(Field(r,"status")),
                    Active=r.TryGetProperty("active",out var active)&&active.ValueKind==JsonValueKind.True,Raw=r.Clone() };
            }).ToList();FilterPlatformRows();PlatformMessage=$"{PlatformRows.Count} kayıt. Değişiklikler ortak veritabanına kaydedilir.";
        }catch(Exception e){if(generation==_platformGeneration){PlatformRows.Clear();_platformAll.Clear();PlatformMessage=e.Message;}}
        finally{if(generation==_platformGeneration)PlatformBusy=false;}
    }
    private static string PlatformStatus(string key)=>key switch {"access"=>"Veri erişimi","correction"=>"Düzeltme","deletion"=>"Silme talebi","closure"=>"Hesap kapatma","received"=>"Alındı","reviewing"=>"İnceleniyor","completed"=>"Tamamlandı","rejected"=>"Reddedildi","booked"=>"Kaydedildi","cancelled"=>"İptal","attended"=>"Katıldı","demo"=>"Test iletisi — gönderilmedi","blocked"=>"Sağlayıcı gerekli","delivered"=>"Uygulama içine teslim","queued"=>"Kuyrukta","processing"=>"Gönderim işleniyor","submitted"=>"Sağlayıcı kabul etti — teslim doğrulanmadı","failed"=>"Başarısız",_=>key};
    private async Task PlatformActionAsync(Func<Task> action)
    {
        if(PlatformBusy)return;
        try{PlatformBusy=true;await action();await RefreshPlatformAsync();}
        catch(Exception e){PlatformMessage=e.Message;}
        finally{PlatformBusy=false;}
    }
    [RelayCommand] private Task CreatePlatformSlotAsync()=>PlatformActionAsync(async()=>
    {
        if(PlatformDepartment is null || !TimeSpan.TryParse(PlatformTime,out var time) || time.TotalHours is <0 or >=24)throw new InvalidOperationException("Müdürlük ve geçerli saat seçin.");
        if(PlatformIsEvent && PlatformEvent is null)throw new InvalidOperationException("Etkinlik seçin.");
        var payload=new Dictionary<string,object>{["kind"]=PlatformIsEvent?"event":"appointment",["title"]=PlatformTitle,["department"]=PlatformDepartment.Id,["startAt"]=PlatformDate.Date.Add(time).ToUniversalTime(),["capacity"]=PlatformCapacity};
        if(PlatformIsEvent)payload["content"]=PlatformEvent!.Id;
        await _api.PlatformWriteAsync("slots",payload);
    });
    [RelayCommand] private Task TogglePlatformSlotAsync()=>PlatformActionAsync(async()=>
    {if(PlatformSelected is null)throw new InvalidOperationException("Bir saat seçin.");await _api.PlatformWriteAsync("slots/"+PlatformSelected.Id,new {active=!PlatformSelected.Active},"PATCH");});
    [RelayCommand] private Task CheckInPlatformAsync()=>PlatformActionAsync(async()=>
    {await _api.PlatformWriteAsync("check-in",new {token=PlatformCheckInToken.Trim()});PlatformCheckInToken="";});
    [RelayCommand] private Task RespondPlatformPrivacyAsync(string status)=>PlatformActionAsync(async()=>
    {if(PlatformSelected is null)throw new InvalidOperationException("Bir talep seçin.");if(MessageBox.Show("Bu yanıt vatandaşa iletilecek. Otomatik veri silme yapılmaz. Onaylıyor musunuz?","Veri talebini yanıtla",MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes)return;await _api.PlatformWriteAsync("privacy/"+PlatformSelected.Id,new {status,response=PlatformResponse},"PATCH");});
    [RelayCommand] private Task RetryPlatformDeliveryAsync()=>PlatformActionAsync(async()=>
    {if(PlatformSelected is null)throw new InvalidOperationException("Bir ileti seçin.");await _api.PlatformWriteAsync("deliveries/"+PlatformSelected.Id+"/retry",new {});});
    [RelayCommand] private Task SavePlatformPolicyAsync()=>PlatformActionAsync(async()=>
    {if(PlatformDepartment is null)throw new InvalidOperationException("Müdürlük seçin.");var weekdays=PlatformWeekdays.Split(',',StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();var closedDates=PlatformClosedDates.Split(['\r','\n',','],StringSplitOptions.RemoveEmptyEntries).Select(s=>s.Trim()).ToArray();await _api.PlatformWriteAsync("policies/"+PlatformDepartment.Id,new {weekdays,opens=PlatformOpens,closes=PlatformCloses,closedDates},"PUT");});
    private void ClearPlatform(){_platformGeneration++;_platformAll.Clear();PlatformRows.Clear();PlatformDepartments.Clear();PlatformEvents.Clear();PlatformSelected=null;PlatformResponse=PlatformCheckInToken=PlatformMessage="";PlatformBusy=false;}
}
