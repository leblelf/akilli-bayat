using System.Collections;
using System.Collections.Specialized;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;

namespace AkilliBayatAdmin.Controls;

/// <summary>Small, data-driven charts. No networking, persistence or generated demo records.</summary>
public abstract class DashboardChart : Grid
{
    public static readonly DependencyProperty ItemsSourceProperty = DependencyProperty.Register(
        nameof(ItemsSource), typeof(IEnumerable), typeof(DashboardChart), new PropertyMetadata(null, SourceChanged));
    public IEnumerable? ItemsSource { get => (IEnumerable?)GetValue(ItemsSourceProperty); set => SetValue(ItemsSourceProperty, value); }
    private static void SourceChanged(DependencyObject target, DependencyPropertyChangedEventArgs args)
    {
        var chart = (DashboardChart)target;
        if (args.OldValue is INotifyCollectionChanged oldSource) CollectionChangedEventManager.RemoveHandler(oldSource, chart.RowsChanged);
        if (args.NewValue is INotifyCollectionChanged newSource) CollectionChangedEventManager.AddHandler(newSource, chart.RowsChanged);
        chart.Rebuild();
    }
    private void RowsChanged(object? sender, NotifyCollectionChangedEventArgs args) => Rebuild();
    protected abstract void Rebuild();
    protected static readonly CultureInfo Turkish = CultureInfo.GetCultureInfo("tr-TR");
    protected static TextBlock Label(string text, string brush = "TextSecondary", double size = 12)
    {
        var label = new TextBlock { Text = text, FontSize = size, TextWrapping = TextWrapping.Wrap, VerticalAlignment = VerticalAlignment.Center };
        label.SetResourceReference(TextBlock.ForegroundProperty, brush);
        return label;
    }
}

public sealed class RequestTrendChart : DashboardChart
{
    public RequestTrendChart() => Rebuild();
    protected override void Rebuild()
    {
        Children.Clear(); RowDefinitions.Clear(); ColumnDefinitions.Clear();
        RowDefinitions.Add(new() { Height = new GridLength(1, GridUnitType.Star) });
        RowDefinitions.Add(new() { Height = GridLength.Auto });
        ColumnDefinitions.Add(new() { Width = new GridLength(38) });
        ColumnDefinitions.Add(new() { Width = new GridLength(1, GridUnitType.Star) });
        var rows = ItemsSource?.OfType<CountRow>().OrderBy(row => row.Key).ToArray() ?? [];
        var max = Math.Max(4, Math.Ceiling(rows.Select(row => row.Count).DefaultIfEmpty(0).Max() / 4d) * 4);
        var axis = new Grid { Margin = new Thickness(0, 0, 6, 0) };
        for (var i = 0; i < 5; i++)
        {
            var label = Label((max * (4 - i) / 4).ToString("N0", Turkish), size: 10);
            label.VerticalAlignment = VerticalAlignment.Top;
            axis.Children.Add(label);
        }
        // Axis text stays at native DPI; only the plot geometry scales.
        axis.SizeChanged += (_, _) =>
        {
            for (var i = 0; i < axis.Children.Count; i++)
                ((TextBlock)axis.Children[i]).Margin = new Thickness(0, Math.Max(0, 4 + (axis.ActualHeight - 20) * i / 4d), 0, 0);
        };
        var canvas = new Canvas { Width = 620, Height = 200, ClipToBounds = true };
        for (var i = 0; i < 5; i++)
        {
            var line = new Line { X1 = 0, X2 = 620, Y1 = i * 50, Y2 = i * 50, StrokeThickness = 1 };
            line.SetResourceReference(Shape.StrokeProperty, "ChartGrid"); canvas.Children.Add(line);
        }
        if (rows.Length > 0)
        {
            var points = new PointCollection();
            var dates = rows.Select(row => DateOnly.TryParseExact(row.Key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) ? date.DayNumber : (int?)null).ToArray();
            var useDates = dates.All(date => date.HasValue) && dates[^1] > dates[0];
            for (var i = 0; i < rows.Length; i++)
            {
                var x = rows.Length == 1 ? 310 : useDates ? (dates[i]!.Value - dates[0]!.Value) * 620d / (dates[^1]!.Value - dates[0]!.Value) : i * 620d / (rows.Length - 1);
                points.Add(new Point(x, 200 - Math.Max(0, rows[i].Count) * 200d / max));
            }
            if (rows.Length > 1)
            {
                var fillPoints = new PointCollection { new(points[0].X, 200) };
                foreach (var point in points) fillPoints.Add(point);
                fillPoints.Add(new(points[^1].X, 200));
                var fill = new Polygon { Points = fillPoints, Opacity = .55 };
                fill.SetResourceReference(Shape.FillProperty, "ChartBlue"); canvas.Children.Add(fill);
                var stroke = new Polyline { Points = points, StrokeThickness = 2, StrokeLineJoin = PenLineJoin.Round };
                stroke.SetResourceReference(Shape.StrokeProperty, "AccentSecond"); canvas.Children.Add(stroke);
            }
            foreach (var point in points)
            {
                var marker = new Ellipse { Width = 5, Height = 5 };
                marker.SetResourceReference(Shape.FillProperty, "AccentSecond");
                Canvas.SetLeft(marker, point.X - 2.5); Canvas.SetTop(marker, point.Y - 2.5); canvas.Children.Add(marker);
            }
        }
        var plot = new Viewbox { Child = canvas, Stretch = Stretch.Fill, Margin = new Thickness(0, 10, 0, 10) };
        Grid.SetColumn(plot, 1); Children.Add(axis); Children.Add(plot);
        var datesRow = new DockPanel { Margin = new Thickness(0, 8, 0, 0) };
        string DisplayDate(string key) => DateTime.TryParseExact(key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) ? date.ToString("dd MMM", Turkish) : key;
        var last = Label(rows.Length > 1 ? DisplayDate(rows[^1].Key) : "", size: 10); last.HorizontalAlignment = HorizontalAlignment.Right;
        DockPanel.SetDock(last, Dock.Right); datesRow.Children.Add(last);
        datesRow.Children.Add(Label(rows.Length > 0 ? DisplayDate(rows[0].Key) : "Son 30 gün", size: 10));
        Grid.SetRow(datesRow, 1); Grid.SetColumn(datesRow, 1); Children.Add(datesRow);
        if (rows.Length == 0)
        {
            var empty = Label("Henüz talep hareketi bulunmuyor"); empty.HorizontalAlignment = HorizontalAlignment.Center;
            Grid.SetColumn(empty, 1); Children.Add(empty);
        }
        System.Windows.Automation.AutomationProperties.SetName(this,
            "Talep hareketleri. " + (rows.Length == 0 ? "Kayıt yok." : string.Join("; ", rows.Select(row => $"{DisplayDate(row.Key)}: {row.Count} başvuru"))));
    }
}

public sealed class CategoryDonutChart : DashboardChart
{
    private static readonly string[] Palette = ["ChartMint", "ChartBlue", "ChartGold", "ChartLavender", "ChartTeal", "ChartRose", "ChartSlate"];
    public CategoryDonutChart() => Rebuild();
    protected override void Rebuild()
    {
        Children.Clear(); ColumnDefinitions.Clear();
        ColumnDefinitions.Add(new() { Width = new GridLength(136) });
        ColumnDefinitions.Add(new() { Width = new GridLength(1, GridUnitType.Star) });
        var rows = ItemsSource?.OfType<MetricCard>().Where(row => row.Value > 0).OrderBy(row => row.Label, StringComparer.CurrentCulture).ToArray() ?? [];
        var total = rows.Sum(row => (long)row.Value);
        var canvas = new Canvas { Width = 160, Height = 160 };
        var ring = new Ellipse { Width = 128, Height = 128, StrokeThickness = 23 };
        ring.SetResourceReference(Shape.StrokeProperty, "SurfaceAlt"); Canvas.SetLeft(ring, 16); Canvas.SetTop(ring, 16); canvas.Children.Add(ring);
        var legend = new StackPanel { Margin = new Thickness(16, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        double start = -90;
        for (var i = 0; i < rows.Length; i++)
        {
            var row = rows[i]; var sweep = row.Value * 360d / total;
            Geometry geometry;
            if (rows.Length == 1) geometry = new CombinedGeometry(GeometryCombineMode.Exclude, new EllipseGeometry(new Point(80, 80), 64, 64), new EllipseGeometry(new Point(80, 80), 41, 41));
            else
            {
                Point Polar(double radius, double degrees) => new(80 + radius * Math.Cos(degrees * Math.PI / 180), 80 + radius * Math.Sin(degrees * Math.PI / 180));
                var shape = new StreamGeometry();
                using (var ctx = shape.Open())
                {
                    ctx.BeginFigure(Polar(64, start), true, true);
                    ctx.ArcTo(Polar(64, start + sweep), new Size(64, 64), 0, sweep > 180, SweepDirection.Clockwise, true, false);
                    ctx.LineTo(Polar(41, start + sweep), true, false);
                    ctx.ArcTo(Polar(41, start), new Size(41, 41), 0, sweep > 180, SweepDirection.Counterclockwise, true, false);
                }
                shape.Freeze(); geometry = shape;
            }
            var path = new Path { Data = geometry, ToolTip = $"{row.Label}: {row.Value:N0}" };
            path.SetResourceReference(Shape.FillProperty, Palette[i % Palette.Length]); canvas.Children.Add(path); start += sweep;
            var item = new Grid { Margin = new Thickness(0, 3, 0, 3), ToolTip = $"{row.Label}: {row.Value:N0}" };
            item.ColumnDefinitions.Add(new() { Width = new GridLength(16) });
            item.ColumnDefinitions.Add(new() { Width = new GridLength(1, GridUnitType.Star) });
            item.ColumnDefinitions.Add(new() { Width = GridLength.Auto });
            var swatch = new Border { Width = 8, Height = 8, CornerRadius = new CornerRadius(1), HorizontalAlignment = HorizontalAlignment.Left };
            swatch.SetResourceReference(Border.BackgroundProperty, Palette[i % Palette.Length]); item.Children.Add(swatch);
            var name = Label(row.Label, size: 11); Grid.SetColumn(name, 1); item.Children.Add(name);
            var value = Label(row.Value.ToString("N0", Turkish), "TextPrimary", 11); value.Margin = new Thickness(8, 0, 0, 0); Grid.SetColumn(value, 2); item.Children.Add(value);
            legend.Children.Add(item);
        }
        var donut = new Grid { Width = 136, Height = 136, VerticalAlignment = VerticalAlignment.Center };
        donut.Children.Add(new Viewbox { Child = canvas });
        var center = new StackPanel { VerticalAlignment = VerticalAlignment.Center, HorizontalAlignment = HorizontalAlignment.Center };
        var totalText = Label(total == 0 ? "—" : total.ToString("N0", Turkish), "TextPrimary", 23); totalText.HorizontalAlignment = HorizontalAlignment.Center;
        center.Children.Add(totalText); var caption = Label(total == 0 ? "Veri yok" : "başvuru", size: 10); caption.HorizontalAlignment = HorizontalAlignment.Center; center.Children.Add(caption);
        donut.Children.Add(center); Children.Add(donut);
        if (rows.Length == 0) legend.Children.Add(Label("Kayıtlar geldikçe kategori dağılımı burada görünecek.", size: 12));
        Grid.SetColumn(legend, 1); Children.Add(legend);
        System.Windows.Automation.AutomationProperties.SetName(this, "Kategori dağılımı. " + string.Join("; ", rows.Select(row => $"{row.Label}: {row.Value}")));
    }
}
