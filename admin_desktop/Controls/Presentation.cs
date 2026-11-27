using System.Collections.Specialized;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace AkilliBayatAdmin.Controls;

public static class Presentation
{
    public static readonly DependencyProperty AnimateProperty = DependencyProperty.RegisterAttached("Animate", typeof(bool), typeof(Presentation), new PropertyMetadata(false, OnAnimate));
    public static void SetAnimate(DependencyObject target, bool value) => target.SetValue(AnimateProperty, value);
    public static bool GetAnimate(DependencyObject target) => (bool)target.GetValue(AnimateProperty);
    private static void OnAnimate(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        if (d is not FrameworkElement element || e.NewValue is not true) return;
        element.IsVisibleChanged += (_, _) =>
        {
            if (element.IsVisible && SystemParameters.ClientAreaAnimation)
                element.BeginAnimation(UIElement.OpacityProperty, new DoubleAnimation(.65, 1, TimeSpan.FromMilliseconds(150)) { FillBehavior = FillBehavior.Stop });
        };
    }

    public static readonly DependencyProperty EmptyHintProperty = DependencyProperty.RegisterAttached("EmptyHint", typeof(string), typeof(Presentation), new PropertyMetadata(null, OnEmptyHint));
    public static void SetEmptyHint(DependencyObject target, string value) => target.SetValue(EmptyHintProperty, value);
    public static string GetEmptyHint(DependencyObject target) => (string)target.GetValue(EmptyHintProperty);
    private static readonly DependencyProperty HintAdornerProperty = DependencyProperty.RegisterAttached("HintAdorner", typeof(EmptyTableAdorner), typeof(Presentation));
    private static void OnEmptyHint(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        if (d is not ItemsControl grid || e.OldValue is not null) return;
        void Refresh()
        {
            var layer = AdornerLayer.GetAdornerLayer(grid);
            if (layer is null) return;
            if (grid.GetValue(HintAdornerProperty) is not EmptyTableAdorner hint)
            { hint = new EmptyTableAdorner(grid); grid.SetValue(HintAdornerProperty, hint); layer.Add(hint); }
            // Adorners live above the page tree and do not inherit a collapsed
            // parent panel. Keep them in sync with the adorned control itself.
            hint.Visibility = grid.HasItems || !grid.IsVisible ? Visibility.Collapsed : Visibility.Visible;
            hint.InvalidateMeasure();
        }
        grid.Loaded += (_, _) => Refresh();
        grid.SizeChanged += (_, _) => Refresh();
        grid.IsVisibleChanged += (_, _) => Refresh();
        grid.Unloaded += (_, _) =>
        {
            if (grid.GetValue(HintAdornerProperty) is EmptyTableAdorner hint)
            {
                AdornerLayer.GetAdornerLayer(grid)?.Remove(hint);
                grid.ClearValue(HintAdornerProperty);
            }
        };
        CollectionChangedEventManager.AddHandler((INotifyCollectionChanged)grid.Items, (_, _) => Refresh());
    }
    private sealed class EmptyTableAdorner : Adorner
    {
        private readonly Border _body;
        public EmptyTableAdorner(ItemsControl grid) : base(grid)
        {
            IsHitTestVisible = false;
            var stack = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
            var icon = new TextBlock { Text = "\uE721", FontFamily = new FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets"), FontSize = 24, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 0, 0, 12) };
            icon.SetResourceReference(TextBlock.ForegroundProperty, "MutedText");stack.Children.Add(icon);
            var title = new TextBlock { Text = "Gösterilecek kayıt bulunmuyor", FontSize = 14, FontWeight = FontWeights.SemiBold, TextAlignment = TextAlignment.Center };
            title.SetResourceReference(TextBlock.ForegroundProperty, "TextPrimary");stack.Children.Add(title);
            var caption = new TextBlock { Text = GetEmptyHint(grid), Margin = new Thickness(0, 6, 0, 0), TextWrapping = TextWrapping.Wrap, TextAlignment = TextAlignment.Center, MaxWidth = 330, FontSize = 12 };
            caption.SetResourceReference(TextBlock.ForegroundProperty, "TextSecondary");stack.Children.Add(caption);
            _body = new Border { Child = stack, Padding = new Thickness(24) }; AddVisualChild(_body);
        }
        protected override int VisualChildrenCount => 1;
        protected override Visual GetVisualChild(int index) => _body;
        private double HeaderHeight => AdornedElement is DataGrid ? 46 : 0;
        protected override Size MeasureOverride(Size constraint) { _body.Measure(new Size(AdornedElement.RenderSize.Width, Math.Max(0, AdornedElement.RenderSize.Height - HeaderHeight))); return AdornedElement.RenderSize; }
        protected override Size ArrangeOverride(Size size) { _body.Arrange(new Rect(0, HeaderHeight, size.Width, Math.Max(0, size.Height - HeaderHeight))); return size; }
    }
}
