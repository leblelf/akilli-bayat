using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Animation;

namespace AkilliBayatAdmin.Controls;

/// <summary>Presentation only: visibility is bound to the real asynchronous command.</summary>
public sealed class LoadingSkeleton : Border
{
    public LoadingSkeleton()
    {
        CornerRadius = new CornerRadius(12); Padding = new Thickness(20);
        BorderThickness = new Thickness(1);
        SetResourceReference(BackgroundProperty, "Surface");
        SetResourceReference(BorderBrushProperty, "BorderColor");
        System.Windows.Automation.AutomationProperties.SetName(this, "Veriler yükleniyor");
        var lines = new StackPanel();
        foreach (var width in new[] { .6, 1d, .8 })
        {
            var row = new Grid { Margin = new Thickness(0, 0, 0, 10) };
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(width, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1 - width, GridUnitType.Star) });
            var bar = new Border { Height = width == .6 ? 20 : 12, CornerRadius = new CornerRadius(5) };
            bar.SetResourceReference(BackgroundProperty, "SurfaceAlt"); row.Children.Add(bar); lines.Children.Add(row);
        }
        Child = lines; IsHitTestVisible = false;
        IsVisibleChanged += (_, _) =>
        {
            BeginAnimation(OpacityProperty, null);
            if (IsVisible && SystemParameters.ClientAreaAnimation)
                BeginAnimation(OpacityProperty, new DoubleAnimation(1, .5, TimeSpan.FromMilliseconds(800)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever });
        };
        Unloaded += (_, _) => BeginAnimation(OpacityProperty, null);
    }
}
