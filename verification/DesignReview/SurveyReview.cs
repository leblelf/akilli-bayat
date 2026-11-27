using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using AkilliBayatAdmin.Models;
using AkilliBayatAdmin.ViewModels;
using AkilliBayatAdmin.Views;
using AkilliBayatAdmin.Services;
internal static partial class Program
{
    private static void VerifySurveyResults(HwndSource source, string output)
    {
        using var vm = new MainViewModel(); vm.InitializeUi();
        vm.CurrentPageKey="surveys"; vm.CurrentViewKind="services";vm.CurrentPageTitle="Anketler";
        vm.SurveyResultsOpen=true;
        vm.SurveyResults=new SurveyResultsDto { Title="Hangi belediye hizmetine öncelik verilmeli?",Participants=2,Page=1,Pages=1,
            Questions=[new SurveyQuestionResult {Title="Önceliğiniz?",AnsweredCount=2,Options=[new SurveyOptionResult{Label="Yol bakım çalışmaları",Count=1,Percentage=50},new SurveyOptionResult{Label="Park ve yeşil alan",Count=1,Percentage=50}]}],
            Responses=[new SurveyPersonResponse{CitizenName="Örnek Vatandaş A",Neighborhood="Merkez",AnswerText="Önceliğiniz?: Yol bakım çalışmaları",CreatedAt=DateTime.UtcNow},new SurveyPersonResponse{CitizenName="Örnek Vatandaş B",Neighborhood="Yeni Mahalle",AnswerText="Önceliğiniz?: Park ve yeşil alan",CreatedAt=DateTime.UtcNow}]};
        vm.SurveyMessage="Yüzdeler seçili filtrelerdeki geçerli cevaplar üzerinden hesaplanır. Yalnız görsel test verisi.";
        foreach(var light in new[]{true,false})
        {
            typeof(ThemeService).GetMethod("Apply",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{light,false});
            var root=new ServiceView{DataContext=vm,Width=1180,Height=900};source.RootVisual=root;
            root.SetResourceReference(Control.BackgroundProperty,"AppBackground");
            root.Measure(new Size(1180,900));root.Arrange(new Rect(0,0,1180,900));root.UpdateLayout();Pump();root.UpdateLayout();
            var buttons=Descendants(root).OfType<Button>().ToList();
            if(!buttons.Any(b=>b.Command==vm.ApplySurveyFilterCommand)||!buttons.Any(b=>b.Command==vm.RefreshSurveyResultsCommand))throw new Exception("Survey command binding missing.");
            if(!Descendants(root).OfType<ProgressBar>().Any(p=>p.Value==50))throw new Exception("Survey percentage bars are not bound.");
            var grid=Descendants(root).OfType<DataGrid>().Single();if(grid.Items.Count!=2)throw new Exception("Survey respondent grid is not bound.");
            var bitmap=new RenderTargetBitmap(1180,900,96,96,PixelFormats.Pbgra32);bitmap.Render(root);
            var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bitmap));using var stream=File.Create(Path.Combine(output,$"survey-results-{(light?"light":"dark")}.png"));encoder.Save(stream);
        }
        source.RootVisual=null;Console.WriteLine("PASS survey light/dark layout, percentage bars, named answers and filter/refresh commands.");
    }
}
