using System.Windows;
using System.Windows.Controls;

namespace AkilliBayatAdmin.Controls;

/// <summary>Equal-width responsive cards, with a bounded column count and no horizontal clipping.</summary>
public sealed class AdaptiveGrid : Panel
{
    public static readonly DependencyProperty MinItemWidthProperty = DependencyProperty.Register(
        nameof(MinItemWidth), typeof(double), typeof(AdaptiveGrid), new FrameworkPropertyMetadata(190d, FrameworkPropertyMetadataOptions.AffectsMeasure));
    public static readonly DependencyProperty MaxColumnsProperty = DependencyProperty.Register(
        nameof(MaxColumns), typeof(int), typeof(AdaptiveGrid), new FrameworkPropertyMetadata(6, FrameworkPropertyMetadataOptions.AffectsMeasure));
    public static readonly DependencyProperty GapProperty = DependencyProperty.Register(
        nameof(Gap), typeof(double), typeof(AdaptiveGrid), new FrameworkPropertyMetadata(12d, FrameworkPropertyMetadataOptions.AffectsMeasure));
    public double MinItemWidth { get => (double)GetValue(MinItemWidthProperty); set => SetValue(MinItemWidthProperty, value); }
    public int MaxColumns { get => (int)GetValue(MaxColumnsProperty); set => SetValue(MaxColumnsProperty, value); }
    public double Gap { get => (double)GetValue(GapProperty); set => SetValue(GapProperty, value); }
    private int Columns(double width)
    {
        var fit = Math.Clamp((int)((width + Gap) / (Math.Max(1, MinItemWidth) + Gap)), 1, Math.Max(1, MaxColumns));
        if (InternalChildren.Count > 0) while (fit > 1 && InternalChildren.Count % fit != 0) fit--;
        return fit;
    }
    protected override Size MeasureOverride(Size availableSize)
    {
        var width = double.IsInfinity(availableSize.Width) ? MinItemWidth * Math.Max(1, MaxColumns) : availableSize.Width;
        var columns = Columns(width); var itemWidth = Math.Max(0, (width - (columns - 1) * Gap) / columns);
        double height = 0, rowHeight = 0; int index = 0;
        foreach (UIElement child in InternalChildren)
        {
            child.Measure(new Size(itemWidth, double.PositiveInfinity)); rowHeight = Math.Max(rowHeight, child.DesiredSize.Height);
            if (++index % columns == 0) { height += rowHeight + Gap; rowHeight = 0; }
        }
        height += index % columns == 0 ? -Math.Min(Gap, height) : rowHeight;
        return new Size(width, Math.Max(0, height));
    }
    protected override Size ArrangeOverride(Size finalSize)
    {
        var columns = Columns(finalSize.Width); var width = Math.Max(0, (finalSize.Width - (columns - 1) * Gap) / columns);
        double y = 0;
        for (int start = 0; start < InternalChildren.Count; start += columns)
        {
            var count = Math.Min(columns, InternalChildren.Count - start);
            var height = Enumerable.Range(start, count).Max(i => InternalChildren[i].DesiredSize.Height);
            for (int col = 0; col < count; col++) InternalChildren[start + col].Arrange(new Rect(col * (width + Gap), y, width, height));
            y += height + Gap;
        }
        return finalSize;
    }
}
