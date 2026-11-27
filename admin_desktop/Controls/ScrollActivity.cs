using System.Windows;
using System.Windows.Controls.Primitives;
using System.Windows.Threading;

namespace AkilliBayatAdmin.Controls;

/// <summary>
/// Reveals a scrollbar briefly when its value changes. Native ScrollViewer input,
/// virtualization, drag/page commands and keyboard navigation are left untouched.
/// </summary>
public static class ScrollActivity
{
    public static readonly DependencyProperty EnabledProperty = DependencyProperty.RegisterAttached(
        "Enabled", typeof(bool), typeof(ScrollActivity), new PropertyMetadata(false, OnEnabledChanged));
    private static readonly DependencyPropertyKey IsActivePropertyKey = DependencyProperty.RegisterAttachedReadOnly(
        "IsActive", typeof(bool), typeof(ScrollActivity), new PropertyMetadata(false));
    public static readonly DependencyProperty IsActiveProperty = IsActivePropertyKey.DependencyProperty;
    private static readonly DependencyProperty StateProperty = DependencyProperty.RegisterAttached(
        "State", typeof(ActivityState), typeof(ScrollActivity));

    public static bool GetEnabled(DependencyObject target) => (bool)target.GetValue(EnabledProperty);
    public static void SetEnabled(DependencyObject target, bool value) => target.SetValue(EnabledProperty, value);
    public static bool GetIsActive(DependencyObject target) => (bool)target.GetValue(IsActiveProperty);

    private static void OnEnabledChanged(DependencyObject target, DependencyPropertyChangedEventArgs args)
    {
        if (target is not ScrollBar bar) return;
        (bar.GetValue(StateProperty) as ActivityState)?.Detach();
        bar.ClearValue(StateProperty);
        if (args.NewValue is true) bar.SetValue(StateProperty, new ActivityState(bar));
    }

    private sealed class ActivityState
    {
        private readonly ScrollBar _bar;
        private readonly DispatcherTimer _timer;
        private bool _attached;

        public ActivityState(ScrollBar bar)
        {
            _bar = bar;
            _timer = new DispatcherTimer(DispatcherPriority.Background, bar.Dispatcher)
            { Interval = TimeSpan.FromMilliseconds(900) };
            _timer.Tick += OnIdle;
            _bar.Loaded += OnLoaded;
            _bar.Unloaded += OnUnloaded;
            if (_bar.IsLoaded) AttachValueHandler();
        }

        private void OnLoaded(object sender, RoutedEventArgs args) => AttachValueHandler();
        private void AttachValueHandler()
        {
            if (_attached) return;
            _bar.ValueChanged += OnValueChanged;
            _attached = true;
        }
        private void OnValueChanged(object sender, RoutedPropertyChangedEventArgs<double> args)
        {
            if (!_bar.IsVisible || args.NewValue == args.OldValue) return;
            _bar.SetValue(IsActivePropertyKey, true);
            _timer.Stop();
            _timer.Start();
        }
        private void OnIdle(object? sender, EventArgs args)
        {
            _timer.Stop();
            _bar.SetValue(IsActivePropertyKey, false);
        }
        private void OnUnloaded(object sender, RoutedEventArgs args)
        {
            _bar.ValueChanged -= OnValueChanged;
            _attached = false;
            OnIdle(null, EventArgs.Empty);
        }
        public void Detach()
        {
            OnUnloaded(_bar, new RoutedEventArgs());
            _bar.Loaded -= OnLoaded;
            _bar.Unloaded -= OnUnloaded;
            _timer.Tick -= OnIdle;
        }
    }
}
