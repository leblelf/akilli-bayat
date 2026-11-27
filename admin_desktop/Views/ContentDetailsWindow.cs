using System.Text.Json.Nodes;
using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.Views;
// Structured editor over ContentItem.details; retains unknown fields and never
// writes to the API until the parent editor's Save/Publish command is executed.
public sealed class ContentDetailsWindow : Window
{
    private readonly ContentItemDto _item;
    private readonly JsonObject _details;
    private readonly StackPanel _root=new(){Margin=new Thickness(24)};
    private readonly List<(TextBox Title,ComboBox Type,TextBox Options,TextBox Min,TextBox Max)> _questions=[];
    private readonly List<(string Code,TextBox Title,TextBox Body,ComboBox Provenance)> _translations=[];
    private readonly Dictionary<string,TextBox> _service=[];
    private CheckBox? _anonymous,_results;
    private readonly TextBox _start=new(),_end=new();
    public ContentDetailsWindow(ContentItemDto item)
    {
        _item=item;_details=(JsonObject)item.Details.DeepClone();Title="İçerik Ayrıntıları ve Çeviriler";Width=760;Height=760;MinWidth=600;MinHeight=500;WindowStartupLocation=WindowStartupLocation.CenterOwner;
        SetResourceReference(BackgroundProperty,"AppBackground");SetResourceReference(ForegroundProperty,"TextPrimary");Content=new ScrollViewer{Content=_root,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
        Heading(item.Title);_root.Children.Add(new TextBlock{Text="Bu penceredeki değişiklikler ana içerik formuna aktarılır. Veritabanına yazmak için ardından Taslak Kaydet veya Yayınla düğmesini kullanın.",TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,0,0,16)});
        Label("Başlangıç (örnek: 2026-12-01 10:00)");_start.Text=item.StartAt?.ToLocalTime().ToString("yyyy-MM-dd HH:mm")??"";_root.Children.Add(_start);
        Label("Bitiş / son katılım");_end.Text=item.EndAt?.ToLocalTime().ToString("yyyy-MM-dd HH:mm")??"";_root.Children.Add(_end);
        if(item.IsSurvey)
        {
            Heading("Anket Soruları");_anonymous=new CheckBox{Content="Anonim sonuçlar: isim ve mahalle gösterilmez",IsChecked=_details["anonymous"]?.GetValue<bool>()??false};_root.Children.Add(_anonymous);
            _results=new CheckBox{Content="Toplu sonuçları vatandaşlara göster",IsChecked=_details["showResults"]?.GetValue<bool>()??false,Margin=new Thickness(0,8,0,8)};_root.Children.Add(_results);
            var questions=_details["questions"] as JsonArray;
            if(questions is not null)foreach(var q in questions.OfType<JsonObject>())AddQuestion(q);
            else if(_details["question"] is not null)AddQuestion(new JsonObject{["id"]="question",["title"]=_details["question"]!.DeepClone(),["options"]=_details["options"]?.DeepClone()});
            else AddQuestion(new JsonObject());
            var add=Button("+ Soru Ekle");add.Click+=(_,_)=>AddQuestion(new JsonObject());_root.Children.Add(add);
        }
        if(item.Type=="service")
        {
            Heading("Hizmet Kataloğu");var service=_details["service"] as JsonObject??new JsonObject();
            foreach(var (key,label) in new[]{("documents","Gerekli belgeler (her satıra bir belge)"),("requirements","Başvuru şartları"),("steps","İşlem adımları (her satıra bir adım)"),("duration","Tahmini süre"),("department","İlgili müdürlük"),("contact","İletişim"),("applicationUrl","Başvuru bağlantısı (HTTPS)")})
            {Label(label);var box=new TextBox{Text=service[key] is JsonArray a?string.Join("\n",a.Select(x=>x?.ToString())):service[key]?.ToString()??"",MinHeight=44,AcceptsReturn=key is "documents" or "steps" or "requirements",TextWrapping=TextWrapping.Wrap};_service[key]=box;_root.Children.Add(box);}
        }
        Heading("Çok Dilli İçerik");_root.Children.Add(new TextBlock{Text="Boş çeviri alanlarında Türkçe kaynak gösterilir. Makine çevirisini kurumsal onaylı olarak işaretlemeyin.",TextWrapping=TextWrapping.Wrap});
        var translations=_details["translations"] as JsonObject??new JsonObject();
        foreach(var (code,name) in new[]{("en","İngilizce"),("de","Almanca"),("ru","Rusça"),("ar","Arapça"),("fr","Fransızca")})
        {
            var row=translations[code] as JsonObject??new JsonObject();Label(name+" başlık");var title=new TextBox{Text=row["title"]?.ToString()??""};_root.Children.Add(title);
            Label(name+" içerik");var body=new TextBox{Text=row["body"]?.ToString()??"",Height=80,AcceptsReturn=true,TextWrapping=TextWrapping.Wrap};_root.Children.Add(body);
            var provenance=new ComboBox{ItemsSource=new[]{"Taslak çeviri","Makine çevirisi — doğrulanmadı","Kurum tarafından doğrulandı"},SelectedIndex=row["provenance"]?.ToString() switch{"verified"=>2,"machine"=>1,_=>0},Margin=new Thickness(0,8,0,16)};_root.Children.Add(provenance);_translations.Add((code,title,body,provenance));
        }
        var save=Button("Düzenlemeye Aktar");save.Click+=Save;_root.Children.Add(save);
    }
    private void Label(string text)=>_root.Children.Add(new TextBlock{Text=text,Margin=new Thickness(0,12,0,5)});
    private void Heading(string text)=>_root.Children.Add(new TextBlock{Text=text,FontSize=20,FontWeight=FontWeights.SemiBold,Margin=new Thickness(0,16,0,12)});
    private Button Button(string text){var b=new Button{Content=text,Margin=new Thickness(0,12,0,0),MinHeight=42};b.SetResourceReference(StyleProperty,"SecondaryButton");return b;}
    private void AddQuestion(JsonObject q)
    {
        var panel=new StackPanel{Margin=new Thickness(0,12,0,8)};
        var title=new TextBox{Text=q["title"]?.ToString()??"",ToolTip="Soru başlığı",Tag=q["id"]?.ToString()??Guid.NewGuid().ToString("N")};
        var type=new ComboBox{ItemsSource=new[]{"Tek seçim","Çoklu seçim","Puanlama","Açık uçlu"},SelectedIndex=q["type"]?.ToString() switch{"multiple"=>1,"rating"=>2,"text"=>3,_=>0},Margin=new Thickness(0,8,0,8)};
        var options=new TextBox{Text=q["options"] is JsonArray a?string.Join("\n",a.Select(x=>x?.ToString())):"",Height=80,AcceptsReturn=true,ToolTip="Seçenekler: her satıra bir seçenek"};
        var min=new TextBox{Text=q["min"]?.ToString()??"1",Width=80,ToolTip="En düşük puan"};var max=new TextBox{Text=q["max"]?.ToString()??"5",Width=80,ToolTip="En yüksek puan"};
        panel.Children.Add(new TextBlock{Text="Soru / tür / seçenekler"});panel.Children.Add(title);panel.Children.Add(type);panel.Children.Add(options);var range=new WrapPanel{Margin=new Thickness(0,8,0,0)};range.Children.Add(new TextBlock{Text="Puan aralığı: ",VerticalAlignment=VerticalAlignment.Center});range.Children.Add(min);range.Children.Add(max);panel.Children.Add(range);
        var entry=(title,type,options,min,max);_questions.Add(entry);var remove=Button("Bu Soruyu Kaldır");remove.Click+=(_,_)=>{_questions.Remove(entry);_root.Children.Remove(panel);};panel.Children.Add(remove);_root.Children.Insert(Math.Min(8+_questions.Count,_root.Children.Count),panel);
    }
    private void Save(object sender,RoutedEventArgs args)
    {
        try
        {
            DateTime? Parse(string value)=>string.IsNullOrWhiteSpace(value)?null:DateTime.Parse(value).ToUniversalTime();var start=Parse(_start.Text);var end=Parse(_end.Text);if(start is not null&&end<=start)throw new InvalidOperationException("Bitiş, başlangıçtan sonra olmalı.");
            if(_item.IsSurvey)
            {
                if(_questions.Count==0)throw new InvalidOperationException("En az bir soru ekleyin.");var questions=new JsonArray();
                foreach(var (title,type,options,min,max) in _questions){var kind=new[]{"single","multiple","rating","text"}[type.SelectedIndex];var choices=options.Text.Split(['\r','\n'],StringSplitOptions.RemoveEmptyEntries).Select(s=>s.Trim()).Distinct().ToArray();if(title.Text.Trim().Length<3)throw new InvalidOperationException("Soru başlığı en az 3 karakter olmalı.");if(kind is "single" or "multiple" && choices.Length<2)throw new InvalidOperationException("En az iki seçenek girin.");var lo=int.Parse(min.Text);var hi=int.Parse(max.Text);if(lo<0||hi>10||hi<=lo)throw new InvalidOperationException("Puan aralığı 0–10 içinde olmalı.");questions.Add(new JsonObject{["id"]=(string)title.Tag,["title"]=title.Text.Trim(),["type"]=kind,["options"]=new JsonArray(choices.Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray()),["min"]=lo,["max"]=hi});}
                _details.Remove("question");_details.Remove("options");_details["questions"]=questions;_details["anonymous"]=_anonymous!.IsChecked==true;_details["showResults"]=_results!.IsChecked==true;
            }
            if(_service.Count>0){var service=new JsonObject();foreach(var (key,box) in _service)service[key]=key is "documents" or "steps"?new JsonArray(box.Text.Split(['\r','\n'],StringSplitOptions.RemoveEmptyEntries).Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray()):JsonValue.Create(box.Text.Trim());var url=_service["applicationUrl"].Text;if(url.Length>0&&(!Uri.TryCreate(url,UriKind.Absolute,out var uri)||uri.Scheme!="https"))throw new InvalidOperationException("Başvuru bağlantısı HTTPS olmalı.");_details["service"]=service;}
            var translations=new JsonObject();foreach(var (code,title,body,provenance) in _translations)if(!string.IsNullOrWhiteSpace(title.Text)||!string.IsNullOrWhiteSpace(body.Text))translations[code]=new JsonObject{["title"]=title.Text.Trim(),["body"]=body.Text.Trim(),["provenance"]=new[]{"draft","machine","verified"}[provenance.SelectedIndex]};_details["translations"]=translations;
            if(_details.ToJsonString().Length>10000)throw new InvalidOperationException("İçerik ayrıntıları 10.000 karakteri aşmamalı.");
            _item.Details=_details;_item.StartAt=start;_item.EndAt=end;DialogResult=true;
        }catch(Exception e){MessageBox.Show(this,e.Message,"Bilgileri kontrol edin",MessageBoxButton.OK,MessageBoxImage.Warning);}
    }
}
