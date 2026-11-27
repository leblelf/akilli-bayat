using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.Services;
using AkilliBayatAdmin.Models;
namespace AkilliBayatAdmin.Views;
public sealed class RolePolicyDto { public string Role { get; set; } = ""; public List<string> Ceiling { get; set; } = []; public List<string> Permissions { get; set; } = []; public string Label => new AdminUser { Role = Role }.RoleDisplay; }
public sealed class RolePolicyWindow : Window
{
    public RolePolicyWindow(ApiClient api, List<RolePolicyDto> policies)
    {
        Title = "Rol ve Yetki Yönetimi"; Width = 760; Height = 760; MinWidth = 600; MinHeight = 500; WindowStartupLocation = WindowStartupLocation.CenterOwner;
        var root = new DockPanel { Margin = new Thickness(24) }; Content = root;
        var bottom = new StackPanel(); DockPanel.SetDock(bottom, Dock.Bottom); root.Children.Add(bottom);
        var message = new TextBlock { Margin = new Thickness(0, 8, 0, 8), TextWrapping = TextWrapping.Wrap }; message.SetResourceReference(TextBlock.ForegroundProperty, "Danger");
        var reason = new TextBox { MaxLength = 1000 }; var password = new PasswordBox(); var confirm = new CheckBox { Content = "Seçtiğim izin değişikliklerini kurumun yetki kararı doğrultusunda onaylıyorum.", Margin = new Thickness(0, 12, 0, 8) };
        bottom.Children.Add(new TextBlock { Text = "Karar / değişiklik gerekçesi (en az 10 karakter)" }); bottom.Children.Add(reason);
        bottom.Children.Add(new TextBlock { Text = "Mevcut parolanızla yeniden doğrulayın", Margin = new Thickness(0, 10, 0, 6) }); bottom.Children.Add(password); bottom.Children.Add(confirm); bottom.Children.Add(message);
        var save = new Button { Content = "Yetki Değişikliklerini Kaydet" }; save.SetResourceReference(StyleProperty, "PrimaryButton"); bottom.Children.Add(save);
        var top = new StackPanel(); DockPanel.SetDock(top, Dock.Top); root.Children.Add(top);
        top.Children.Add(new TextBlock { Text = "Rol ve Yetki Yönetimi", FontSize = 24, FontWeight = FontWeights.SemiBold });
        top.Children.Add(new TextBlock { Text = "İzinler rolün güvenli üst sınırından seçilir. Müdürlük ve görev kapsamı genişletilemez. Değişiklikler açık oturumlara da uygulanır.", Margin = new Thickness(0, 12, 0, 16), TextWrapping = TextWrapping.Wrap });
        var roles = new ComboBox { ItemsSource = policies, DisplayMemberPath = "Label", Margin = new Thickness(0, 0, 0, 16) }; top.Children.Add(roles);
        var permissions = new StackPanel(); root.Children.Add(new ScrollViewer { Content = permissions, VerticalScrollBarVisibility = ScrollBarVisibility.Auto });
        roles.SelectionChanged += (_, _) => { permissions.Children.Clear(); if (roles.SelectedItem is not RolePolicyDto policy) return; foreach (var capability in policy.Ceiling) permissions.Children.Add(new CheckBox { Content = Translate(capability), Tag = capability, IsChecked = policy.Permissions.Contains(capability), Margin = new Thickness(0, 4, 0, 4) }); confirm.IsChecked = false; message.Text = ""; };
        save.Click += async (_, _) =>
        {
            if (roles.SelectedItem is not RolePolicyDto policy) return;
            try { if (confirm.IsChecked != true || reason.Text.Trim().Length < 10) throw new InvalidOperationException("Gerekçe ve açık onay gerekli."); save.IsEnabled = false; await api.ReauthenticateAsync(password.Password); password.Clear(); var values = permissions.Children.OfType<CheckBox>().Where(item => item.IsChecked == true).Select(item => (string)item.Tag).ToList(); await api.SaveRolePolicyAsync(policy.Role, values, reason.Text.Trim()); policy.Permissions = values; confirm.IsChecked = false; message.Text = "Yetkiler kaydedildi. Menülerin yenilenmesi için ilgili hesap yeniden giriş yapabilir; sunucu denetimi hemen uygulanır."; } catch (Exception error) { message.Text = error.Message; } finally { save.IsEnabled = true; password.Clear(); }
        };
        Closed += (_, _) => password.Clear(); roles.SelectedIndex = 0;
    }
    private static string Translate(string permission)
    {
        var p = permission.Split('.'); var module = p[0] switch { "dashboard" => "Genel bakış", "citizens" => "Vatandaşlar", "staff" => "Personel", "departments" => "Müdürlükler", "neighborhoods" => "Mahalleler", "requests" => "Talepler", "operations" => "Evrak ve işler", "content" => "İçerik", "announcements" => "Duyurular", "emergencies" => "Acil durum", "notifications" => "Bildirimler", "reports" => "Raporlar", "files" => "Dosyalar", _ => p[0] };
        var action = p.Last() switch { "read" => "Görüntüle", "create" => "Oluştur", "update" => "Düzenle", "updateStatus" => "Durum değiştir", "assign" => "Görevlendir", "delete" => "Kaldır", "note" => "Not ekle", "publish" => "Yayınla", "send" => "Gönder", "export" => "Dışa aktar", "write" => "Dosya yükle / kaldır", "approve" => "Onayla / reddet", "submit" => "Onaya gönder", "report" => "Raporla", _ => p.Last() }; return module + " · " + action;
    }
}
