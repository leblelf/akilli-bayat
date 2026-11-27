using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using AkilliBayatAdmin.Controls;

internal static partial class Program
{
    private static void VerifyScrollBars(HwndSource source, string output, bool light)
    {
        var table = new DataGrid { Height=180, Width=300, IsReadOnly=true, MinHeight=0 };
        table.Columns.Add(new DataGridTextColumn { Header="Görsel test kaydı", Binding=new System.Windows.Data.Binding(), Width=600 });
        table.ItemsSource=Enumerable.Range(1,40).Select(n=>$"Yalnız arayüz testi {n}").ToArray();
        var cases=new (string Name,Control Control)[] {
            ("page",new ScrollViewer { Height=180, Width=300, VerticalScrollBarVisibility=ScrollBarVisibility.Auto, HorizontalScrollBarVisibility=ScrollBarVisibility.Auto, Content=new Border { Height=1400, Width=900 } }),
            ("table",table),
            ("list",new ListBox { Height=180, Width=300, ItemsSource=Enumerable.Range(1,40).Select(n=>$"Yalnız arayüz testi {n}").ToArray() }),
            ("text",new TextBox { Height=180, Width=300, AcceptsReturn=true, VerticalScrollBarVisibility=ScrollBarVisibility.Auto, Text=string.Join("\n",Enumerable.Range(1,40).Select(n=>$"Yalnız arayüz testi {n}")) })
        };
        foreach(var test in cases)
        {
            var host=new Border { Width=340, Height=220, Padding=new Thickness(20), Child=test.Control };
            host.SetResourceReference(Border.BackgroundProperty,"Surface");source.RootVisual=host;
            host.Measure(new Size(340,220));host.Arrange(new Rect(0,0,340,220));host.UpdateLayout();Pump();
            var viewer=test.Control as ScrollViewer??Descendants(host).OfType<ScrollViewer>().First();
            var bars=Descendants(host).OfType<ScrollBar>().Where(b=>b.IsVisible).ToArray();
            var vertical=bars.Single(b=>b.Orientation==Orientation.Vertical);
            foreach(var bar in bars)
                if(!ScrollActivity.GetEnabled(bar))throw new Exception(test.Name+" did not receive the shared scrollbar style.");
            var thumb=(Thumb)vertical.Template.FindName("IndicatorThumb",vertical);
            if(thumb is null || vertical.ActualWidth>10.1)throw new Exception(test.Name+" still has native wide scrollbar chrome.");
            WaitForScrollIdle();
            if(!SystemParameters.HighContrast&&thumb.Opacity!=0)throw new Exception(test.Name+" scrollbar should be hidden when idle.");
            var before=viewer.VerticalOffset;
            viewer.RaiseEvent(new MouseWheelEventArgs(Mouse.PrimaryDevice,Environment.TickCount,-120) { RoutedEvent=Mouse.MouseWheelEvent });Pump();
            if(viewer.VerticalOffset<=before)throw new Exception(test.Name+" mouse wheel scrolling stopped working.");
            if(!ScrollActivity.GetIsActive(vertical)||thumb.Opacity==0)throw new Exception(test.Name+" scrollbar should appear while scrolling.");
            // Native scrollbar commands and thumb events must still reach its ScrollViewer.
            before=viewer.VerticalOffset;ScrollBar.PageDownCommand.Execute(null,vertical);Pump();
            if(viewer.VerticalOffset<=before)throw new Exception(test.Name+" page-down command stopped working.");
            before=viewer.VerticalOffset;
            thumb.RaiseEvent(new DragStartedEventArgs(0,0) { RoutedEvent=Thumb.DragStartedEvent });
            thumb.RaiseEvent(new DragDeltaEventArgs(0,8) { RoutedEvent=Thumb.DragDeltaEvent });
            thumb.RaiseEvent(new DragCompletedEventArgs(0,8,false) { RoutedEvent=Thumb.DragCompletedEvent });Pump();
            if(viewer.VerticalOffset<=before)throw new Exception(test.Name+" native thumb drag stopped working.");
            if(test.Name is "page" or "table")
            {
                var horizontal=bars.Single(b=>b.Orientation==Orientation.Horizontal);
                if(horizontal.ActualHeight>10.1)throw new Exception("Horizontal scrollbar is too tall.");
                viewer.ScrollToHorizontalOffset(80);Pump();
                if(viewer.HorizontalOffset<=0||!ScrollActivity.GetIsActive(horizontal))throw new Exception("Horizontal scrolling failed.");
            }
            SaveScrollImage(host,Path.Combine(output,$"scroll-{test.Name}-{(light?"light":"dark")}-active.png"));
            WaitForScrollIdle();
            if(ScrollActivity.GetIsActive(vertical)||(!SystemParameters.HighContrast&&thumb.Opacity!=0))throw new Exception(test.Name+" scrollbar did not hide after scrolling.");
            SaveScrollImage(host,Path.Combine(output,$"scroll-{test.Name}-{(light?"light":"dark")}-idle.png"));
            source.RootVisual=null;Pump();
            if(ScrollActivity.GetIsActive(vertical))throw new Exception("Unloaded scrollbar retained activity state.");
        }
        Console.WriteLine($"PASS {(light?"light":"dark")} quiet scrollbars: page/table/list/text, wheel, page command, thumb drag, horizontal scroll, 900 ms auto-hide and unload.");
    }
    private static void Pump()=>Dispatcher.CurrentDispatcher.Invoke(()=>{},DispatcherPriority.ApplicationIdle);
    private static void WaitForScrollIdle()
    {
        var frame=new DispatcherFrame();var timer=new DispatcherTimer(DispatcherPriority.Background) { Interval=TimeSpan.FromMilliseconds(1050) };
        timer.Tick+=(_,_)=>{timer.Stop();frame.Continue=false;};timer.Start();Dispatcher.PushFrame(frame);
    }
    private static void SaveScrollImage(FrameworkElement element,string path)
    {
        var bitmap=new RenderTargetBitmap(340,220,96,96,PixelFormats.Pbgra32);bitmap.Render(element);
        var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bitmap));using var stream=File.Create(path);encoder.Save(stream);
    }
}
