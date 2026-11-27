using System.Windows;
using System.Windows.Controls;
using AkilliBayatAdmin.ViewModels;

namespace AkilliBayatAdmin.Views;

public sealed class PasswordResetWindow : Window
{
    public PasswordResetWindow(MainViewModel vm)
    {
        Title = "Şifre Kurtarma"; Width = 490; Height = 550; ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        SetResourceReference(BackgroundProperty, "Surface"); SetResourceReference(ForegroundProperty, "TextPrimary");
        var panel = new StackPanel { Margin = new Thickness(24) };
        panel.Children.Add(new TextBlock { Text = "Şifre Kurtarma", FontSize = 24, FontWeight = FontWeights.SemiBold });
        panel.Children.Add(new TextBlock { Text = "Giriş ekranındaki hesabın kayıtlı e-posta adresine tek kullanımlık kurtarma bağlantısı talep edin. E-posta servisi yapılandırılmadıysa yöneticiye başvurun.", TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 12, 0, 16) });
        var request = new Button { Content = "Kurtarma E-postası Talep Et" }; panel.Children.Add(request);
        panel.Children.Add(new TextBlock { Text = "E-postadaki tek kullanımlık kod / token", Margin = new Thickness(0, 24, 0, 6) });
        var token = new TextBox(); panel.Children.Add(token);
        panel.Children.Add(new TextBlock { Text = "Yeni şifre (en az 12 karakter, harf ve rakam/sembol)", Margin = new Thickness(0, 12, 0, 6) });
        var password = new PasswordBox(); panel.Children.Add(password);
        var reset = new Button { Content = "Şifreyi Yenile", Margin = new Thickness(0, 16, 0, 12) }; panel.Children.Add(reset);
        var message = new TextBlock { TextWrapping = TextWrapping.Wrap }; panel.Children.Add(message);
        request.Click += async (_, _) => { request.IsEnabled = false; try { message.Text = await vm.RequestPasswordResetAsync(); } catch (Exception error) { message.Text = error.Message; } finally { request.IsEnabled = true; } };
        reset.Click += async (_, _) =>
        {
            reset.IsEnabled = false;
            try { await vm.ResetPasswordWithTokenAsync(token.Text, password.Password); token.Clear(); password.Clear(); message.Text = "Şifreniz değiştirildi. Yeni şifrenizle giriş yapabilirsiniz."; }
            catch (Exception error) { message.Text = error.Message; }
            finally { reset.IsEnabled = true; }
        };
        Content = panel;
    }
}
