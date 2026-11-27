using System.Globalization;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;

namespace AkilliBayatAdmin.Views;

/// <summary>Shared accessible form shell; domain fields remain typed and server-validated.</summary>
public sealed class OperationFormWindow : Window
{
    private readonly StackPanel _fields = new() { Margin = new Thickness(24) };
    private readonly TextBlock _error = new() { TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 12, 0, 8) };
    private readonly Dictionary<string, Func<object?>> _readers = [];
    private Func<Dictionary<string, object?>> _payload = () => [];
    public Func<Dictionary<string, object?>, Task>? SaveAsync { get; set; }
    private OperationFormWindow(string title)
    {
        Title = title; Width = 680; Height = 740; MinWidth = 540; MinHeight = 480;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        var root = new DockPanel();
        var footer = new StackPanel { Margin = new Thickness(24, 0, 24, 20) };
        _error.SetResourceReference(TextBlock.ForegroundProperty, "Danger");
        AutomationProperties.SetLiveSetting(_error, AutomationLiveSetting.Assertive);
        footer.Children.Add(_error);
        var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
        var cancel = new Button { Content = "Vazgeç", IsCancel = true, Margin = new Thickness(0, 0, 12, 0) }; cancel.SetResourceReference(StyleProperty, "SecondaryButton");
        var save = new Button { Content = "Onayla ve Kaydet", IsDefault = true }; save.SetResourceReference(StyleProperty, "PrimaryButton");
        save.Click += async (_, _) =>
        {
            try { _error.Text = ""; save.IsEnabled = false; var payload = _payload(); if (SaveAsync is null) throw new InvalidOperationException("Kayıt bağlantısı hazır değil."); await SaveAsync(payload); DialogResult = true; }
            catch (Exception error) { _error.Text = error.Message; }
            finally { save.IsEnabled = true; }
        };
        buttons.Children.Add(cancel); buttons.Children.Add(save); footer.Children.Add(buttons);
        DockPanel.SetDock(footer, Dock.Bottom); root.Children.Add(footer);
        var scroll = new ScrollViewer { Content = _fields, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled };
        root.Children.Add(scroll); Content = root;
        _fields.Children.Add(new TextBlock { Text = title, FontSize = 24, FontWeight = FontWeights.SemiBold, Margin = new Thickness(0, 0, 0, 16) });
        if (Services.ClientSecurityPolicy.IsDemo) _fields.Children.Add(new TextBlock { Text = "DEMO — ÖRNEK VERİ · Bu işlem yalnız demo veritabanına kaydedilir.", Margin = new Thickness(0, 0, 0, 16) });
    }
    private void Add(string label, FrameworkElement control)
    {
        _fields.Children.Add(new Label { Content = label, Target = control, Padding = new Thickness(0, 0, 0, 6) });
        control.Margin = new Thickness(0, 0, 0, 16); AutomationProperties.SetName(control, label); _fields.Children.Add(control);
    }
    private void Text(string key, string label, string value = "", int max = 180, bool multiline = false)
    {
        var box = new TextBox { Text = value, MaxLength = max, AcceptsReturn = multiline, TextWrapping = multiline ? TextWrapping.Wrap : TextWrapping.NoWrap };
        if (multiline) { box.Height = 100; box.VerticalContentAlignment = VerticalAlignment.Top; box.VerticalScrollBarVisibility = ScrollBarVisibility.Auto; }
        Add(label, box); _readers[key] = () => box.Text.Trim();
    }
    private void Number(string key, string label, string value = "0")
    {
        Text(key, label, value, 24); var read = _readers[key];
        _readers[key] = () => double.TryParse(read()?.ToString(), NumberStyles.Float, CultureInfo.CurrentCulture, out var number) && double.IsFinite(number) ? number : throw new InvalidOperationException($"{label} için geçerli sayı girin.");
    }
    private ComboBox Options(string key, string label, IEnumerable<OptionItem> options, string? selected = null, bool required = true)
    {
        var items = options.ToList(); if (!required) items.Insert(0, new("", "Seçilmedi"));
        var box = new ComboBox { ItemsSource = items, DisplayMemberPath = "Label", SelectedValuePath = "Key" };
        box.SelectedValue = selected ?? items.FirstOrDefault()?.Key; Add(label, box);
        _readers[key] = () => box.SelectedValue?.ToString() is { Length: > 0 } value ? value : required ? throw new InvalidOperationException($"{label} seçin.") : null;
        return box;
    }
    private void Date(string key, string label, DateTime? value, bool required = true)
    {
        var picker = new DatePicker { SelectedDate = value }; Add(label, picker);
        _readers[key] = () => picker.SelectedDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? (required ? throw new InvalidOperationException($"{label} seçin.") : null);
    }
    private Dictionary<string, object?> Values() => _readers.ToDictionary(item => item.Key, item => item.Value());
    public OperationFormWindow(string kind, OperationOptions options, OperationRecordDto? record, bool staffOnly)
        : this((record is null ? "Yeni kayıt · " : "Düzenle · ") + OperationLabels.Kind(kind))
    {
        string Detail(string key, string fallback = "") => record?.Details.GetValueOrDefault(key).ToString() is { Length: > 0 } text ? text : fallback;
        Text("title", "Başlık *", record?.Title ?? ""); Text("description", "Açıklama * (en az 10 karakter)", record?.Description ?? "", 5000, true);
        Text("neighborhood", "Mahalle", record?.Neighborhood ?? "", 120); Date("dueAt", "Son tarih", record?.DueAt, false);
        ComboBox? department = null, assignee = null;
        if (!staffOnly || record is null)
        {
            department = Options("department", "İlgili müdürlük *", options.Departments.Select(item => new OptionItem(item.Id, item.Name)), record?.Department?.Id);
            assignee = Options("assignedStaff", "Sorumlu personel", [], record?.AssignedStaff?.Id, false);
            void UpdateStaff()
            {
                var selected = department.SelectedValue?.ToString(); var prior = assignee.SelectedValue?.ToString() ?? record?.AssignedStaff?.Id;
                assignee.ItemsSource = new[] { new OptionItem("", "Atanmadı") }.Concat(options.Staff.Where(item => item.Department == selected).Select(item => new OptionItem(item.Id, item.Name))).ToList();
                assignee.SelectedValue = prior; if (assignee.SelectedIndex < 0) assignee.SelectedIndex = 0;
            }
            department.SelectionChanged += (_, _) => UpdateStaff(); UpdateStaff();
            if (staffOnly)
            {
                department.IsEnabled = false;
                assignee.SelectedValue = options.Staff.FirstOrDefault()?.Id;
                assignee.IsEnabled = false;
            }
            Options("priority", "Öncelik", [new("normal", "Normal"), new("high", "Yüksek"), new("critical", "Kritik")], record?.Priority ?? "normal");
        }
        var commonKeys = _readers.Keys.ToHashSet();
        void DetailText(string key, string label, string fallback = "", int max = 180) => Text(key, label, Detail(key, fallback), max);
        void DetailNumber(string key, string label, string fallback = "0") => Number(key, label, Detail(key, fallback));
        void Enum(string key, string label, params string[] values) => Options(key, label, values.Select(value => new OptionItem(value, OperationLabels.Value(value))), Detail(key, values[0]));
        switch (kind)
        {
            case "application":
                Options("applicant", "Başvuran vatandaş *", options.Citizens.Select(item => new OptionItem(item.Id, item.Name)), Detail("applicant"));
                DetailText("subject", "Başvuru konusu *", max: 80); Enum("channel", "Başvuru kanalı", "desk", "phone", "online"); break;
            case "incoming": case "outgoing":
                DetailText("correspondent", kind == "incoming" ? "Gönderen kurum / kişi *" : "Alıcı kurum / kişi *"); DetailText("externalNumber", "Dış evrak numarası", max: 80);
                Date("documentDate", "Evrak tarihi *", DateTime.TryParse(Detail("documentDate"), out var date) ? date : DateTime.Today); Enum("confidentiality", "Gizlilik", "normal", "restricted"); break;
            case "task":
                DetailText("workType", "İş türü *", max: 80); DetailNumber("estimatedHours", "Tahmini süre (saat)");
                if (record?.Details.ContainsKey("requestId") == true) _readers["requestId"] = () => string.IsNullOrEmpty(Detail("requestId")) ? null : Detail("requestId"); break;
            case "animal":
                Enum("species", "Hayvan türü", "cat", "dog", "other"); Enum("sex", "Cinsiyet", "female", "male", "unknown"); DetailText("health", "Sağlık durumu *", max: 300); DetailText("tag", "Küpe / kayıt numarası *", max: 80); Enum("adoption", "Sahiplendirme durumu", "care", "available", "adopted", "released"); break;
            case "veterinary":
                var animals = Options("animalId", "Hayvan kaydı *", options.Animals.Select(item => new OptionItem(item.Id, item.Label)), Detail("animalId"));
                if (department is not null)
                {
                    void FilterAnimals() { var current = animals.SelectedValue?.ToString(); animals.ItemsSource = options.Animals.Where(item => item.Department == department.SelectedValue?.ToString()).Select(item => new OptionItem(item.Id, item.Label)).ToList(); animals.SelectedValue = current; }
                    department.SelectionChanged += (_, _) => FilterAnimals(); FilterAnimals();
                }
                Enum("procedure", "Veteriner işlemi", "examination", "vaccination", "sterilization", "treatment"); Date("performedAt", "İşlem tarihi", DateTime.TryParse(Detail("performedAt"), out var performed) ? performed : DateTime.Today); DetailText("outcome", "İşlem sonucu *", max: 1000); break;
            case "agriculture":
                Enum("serviceType", "Hizmet türü", "consultation", "grant", "irrigation", "inspection"); DetailText("crop", "Ürün *", max: 100); DetailNumber("hectares", "Alan (hektar)"); DetailNumber("supportAmount", "Destek tutarı (TL)"); break;
            case "tourism":
                Enum("category", "Yer kategorisi", "nature", "history", "culture"); DetailNumber("latitude", "Enlem", "40,642577"); DetailNumber("longitude", "Boylam", "34,258556"); DetailText("visitingHours", "Ziyaret saatleri *", max: 160);
                var accessible = new CheckBox { Content = "Erişilebilir alan", IsChecked = Detail("accessible") == "True" || Detail("accessible") == "true" }; Add("Erişilebilirlik", accessible); _readers["accessible"] = () => accessible.IsChecked == true; break;
        }
        _payload = () =>
        {
            var all = Values(); var result = all.Where(item => commonKeys.Contains(item.Key)).ToDictionary();
            result["details"] = all.Where(item => !commonKeys.Contains(item.Key)).ToDictionary();
            if (record is null) result["kind"] = kind; else result["revision"] = record.Revision;
            return result;
        };
    }
    public static OperationFormWindow CreateAction(string action, OperationOptions options, OperationRecordDto record)
    {
        var form = new OperationFormWindow(OperationLabels.Action(action));
        form._fields.Children.Add(new TextBlock { Text = $"{record.Number}\n{record.Title}", Margin = new Thickness(0, 0, 0, 16), FontWeight = FontWeights.SemiBold });
        form.Text("note", action == "reject" ? "Ret gerekçesi * (en az 5 karakter)" : "İşlem açıklaması / not", max: 1000, multiline: true);
        if (action == "assign")
        {
            var department = form.Options("department", "Hedef müdürlük *", options.Departments.Select(item => new OptionItem(item.Id, item.Name)), record.Department?.Id);
            var staff = form.Options("assignedStaff", "Personel", [], record.AssignedStaff?.Id, false);
            void Update() { staff.ItemsSource = new[] { new OptionItem("", "Atanmadı") }.Concat(options.Staff.Where(item => item.Department == department.SelectedValue?.ToString()).Select(item => new OptionItem(item.Id, item.Name))).ToList(); staff.SelectedIndex = 0; }
            department.SelectionChanged += (_, _) => Update(); Update();
        }
        if (action == "submit")
        {
            form.Options("approvalPurpose", "Onay amacı *", [new("assignment", "Görevlendirme onayı — iş daha sonra yapılacak"), new("completion", "Tamamlama onayı — yapılan iş kontrol edilecek")], record.Status == "inProgress" || record.Kind is "incoming" or "outgoing" ? "completion" : "assignment");
            var eligible = options.Approvers.Where(item => item.Role == "president" || item.Department == record.Department?.Id || item.ManagedDepartments.Contains(record.Department?.Id ?? "")).Select(item => new OptionItem(item.Id, item.Name)).ToList();
            for (var index = 0; index < 3; index++) form.Options("approver" + index, $"{index + 1}. onaycı" + (index == 0 ? " *" : " (isteğe bağlı)"), eligible, required: index == 0);
        }
        if (action is "approve" or "reject" or "archive")
        {
            var password = new PasswordBox(); form.Add("Kritik işlem: mevcut parolanızla yeniden doğrulayın *", password); form._readers["password"] = () => password.Password;
            form.Closed += (_, _) => password.Clear();
        }
        form._payload = () =>
        {
            var result = form.Values(); result["action"] = action; result["revision"] = record.Revision;
            if (action == "submit") { var approvers = Enumerable.Range(0, 3).Select(index => result["approver" + index]).Where(value => value is not null).ToList(); for (var index = 0; index < 3; index++) result.Remove("approver" + index); result["approvers"] = approvers; }
            return result;
        };
        return form;
    }
}
