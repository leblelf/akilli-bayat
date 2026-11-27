using System.Diagnostics;
using System.Net;
namespace BayatMobilePresentation;
internal static class SharedPresentation {
    private const string Url="http://127.0.0.1:4188/connection.html";
    public static void Run(bool verify){
        using var mutex=new Mutex(true,"Local\\AkilliBayatSharedMobile",out bool first);
        if(!first){if(!verify)Open();else Environment.ExitCode=2;return;}
        var node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
        var script=Path.Combine(AppContext.BaseDirectory,"shared-gateway.mjs");
        if(!File.Exists(node)||!File.Exists(script)){if(verify){Environment.ExitCode=1;return;}MessageBox.Show("Ortak sunum için yönetici uygulamasının Node.js bileşeni ve shared-gateway.mjs dosyası gerekli.","Akıllı Bayat");return;}
        var info=new ProcessStartInfo(node){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,WorkingDirectory=AppContext.BaseDirectory,RedirectStandardOutput=true,RedirectStandardError=true};
        info.ArgumentList.Add(script);info.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory,"web"));
        using var process=new Process{StartInfo=info};
        try{
            process.OutputDataReceived+=(_,_)=>{};process.ErrorDataReceived+=(_,_)=>{};
            process.Start();process.BeginOutputReadLine();process.BeginErrorReadLine();
            using var client=new HttpClient{Timeout=TimeSpan.FromSeconds(3)};bool ready=false;
            for(int attempt=0;attempt<15;attempt++){if(process.HasExited)break;try{var r=client.GetAsync("http://127.0.0.1:4188/connection-info").GetAwaiter().GetResult();if(r.IsSuccessStatusCode){ready=true;break;}}catch{}Thread.Sleep(250);}
            if(!ready){if(verify)Environment.ExitCode=1;else MessageBox.Show("Ortak sunum açılamadı. 4188 portunu ve Node.js kurulumunu kontrol edin.","Akıllı Bayat");return;}
            if(verify){var denied=client.GetAsync("http://127.0.0.1:4188/api/v1/admin/users").GetAwaiter().GetResult();if(denied.StatusCode!=HttpStatusCode.Forbidden)Environment.ExitCode=1;return;}
            using var tray=new NotifyIcon{Icon=SystemIcons.Application,Text="Akıllı Bayat Ortak Mobil",Visible=true,ContextMenuStrip=new ContextMenuStrip()};
            tray.ContextMenuStrip.Items.Add("Telefon bağlantısını göster",null,(_,_)=>Open());
            tray.ContextMenuStrip.Items.Add("Mobil paylaşımı kapat",null,(_,_)=>Application.Exit());tray.DoubleClick+=(_,_)=>Open();
            Open();Application.Run();tray.Visible=false;
        }catch(Exception){if(verify)Environment.ExitCode=1;else MessageBox.Show("Ortak mobil sunum başlatılamadı.","Akıllı Bayat");}
        finally{try{if(!process.HasExited)process.Kill();}catch{} }
    }
    private static void Open(){Process.Start(new ProcessStartInfo(Url){UseShellExecute=true});}
}
