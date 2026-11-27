using System.Windows;
using System.Windows.Controls;

namespace AkilliBayatAdmin.Controls;

/// <summary>Text + semantic colour; never relies on colour alone to convey status.</summary>
public sealed class StatusBadge : Border
{
    public static readonly DependencyProperty TextProperty = DependencyProperty.Register(nameof(Text), typeof(string),
        typeof(StatusBadge), new PropertyMetadata("", (d, _) => ((StatusBadge)d).Refresh()));
    public string Text { get => (string)GetValue(TextProperty); set => SetValue(TextProperty, value); }
    private readonly TextBlock _label = new() { FontSize = 11, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.NoWrap };
    public StatusBadge() { Child = _label; Padding = new Thickness(9, 5, 9, 5); CornerRadius = new CornerRadius(6); HorizontalAlignment = HorizontalAlignment.Left; Refresh(); }
    private void Refresh()
    {
        _label.Text = Text;
        var value = (Text ?? "").ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
        var tone = value.Contains("tamam") || value.Contains("yayında") || value == "aktif" ? "Success" :
            value.Contains("redd") || value.Contains("iptal") || value.Contains("kritik") ? "Danger" :
            value.Contains("işlem") || value.Contains("yüksek") || value.Contains("bekl") ? "Warning" :
            value.Contains("atan") || value.Contains("personel") || value.Contains("planlan") ? "Purple" : "Accent";
        SetResourceReference(BackgroundProperty, tone == "Accent" ? "AccentSoft" : tone + "Soft");
        _label.SetResourceReference(TextBlock.ForegroundProperty, tone);
        ToolTip = Text;
    }
}
