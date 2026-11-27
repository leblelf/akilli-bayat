using System.Windows.Threading;
using CommunityToolkit.Mvvm.ComponentModel;

namespace AkilliBayatAdmin.Models;

/// <summary>A UI-thread notice whose lifetime restarts with each new message.</summary>
public sealed class TransientNotice : ObservableObject, IDisposable
{
    private readonly DispatcherTimer _timer = new(DispatcherPriority.Background)
    {
        Interval = TimeSpan.FromSeconds(2)
    };
    private string _message = "";
    private bool _disposed;

    public string Message
    {
        get => _message;
        private set => SetProperty(ref _message, value);
    }

    public TransientNotice() => _timer.Tick += OnElapsed;

    public void Show(string message)
    {
        if (_disposed) return;
        _timer.Stop();
        Message = message;
        if (!string.IsNullOrWhiteSpace(message)) _timer.Start();
    }

    public void Clear()
    {
        _timer.Stop();
        Message = "";
    }

    private void OnElapsed(object? sender, EventArgs e) => Clear();

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        Clear();
        _timer.Tick -= OnElapsed;
    }
}
