using System.Diagnostics;
using System.Net;
using System.Text;

namespace BayatMobilePresentation;
internal static class Program
{
    private const string Url = "http://127.0.0.1:4187/";
    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if(args.Contains("--shared")){SharedPresentation.Run(args.Contains("--verify"));return;}
        using var mutex=new Mutex(true,"Local\\AkilliBayatMobilePresentation-1",out bool first);
        if(!first){Open();return;}
        string root=Path.Combine(AppContext.BaseDirectory,"web");
        if(!File.Exists(Path.Combine(root,"prototype.html"))){MessageBox.Show("web klasörü bulunamadı. Sunum klasörünü tüm dosyalarıyla birlikte taşıyın.","Akıllı Bayat");return;}
        using var server=new HttpListener();server.Prefixes.Add(Url);
        try{server.Start();}catch(Exception){MessageBox.Show("Sunum bağlantısı açılamadı. 4187 portunu kullanan başka bir program olabilir.","Akıllı Bayat");return;}
        using var tray=new NotifyIcon {Icon=SystemIcons.Application,Text="Akıllı Bayat Mobil Sunum",Visible=true,ContextMenuStrip=new ContextMenuStrip()};
        tray.ContextMenuStrip.Items.Add("Sunumu aç",null,(_,_)=>Open());
        tray.ContextMenuStrip.Items.Add("Sunumu kapat",null,(_,_)=>Application.Exit());
        tray.DoubleClick+=(_,_)=>Open();
        _=Task.Run(async()=>{while(server.IsListening){try{var context=await server.GetContextAsync();_=Serve(context,root);}catch(HttpListenerException){break;}catch(ObjectDisposedException){break;}}});
        if(args.Contains("--verify")) {
            try {
                using var client=new HttpClient();
                string html=client.GetStringAsync(Url+"prototype.html").GetAwaiter().GetResult();
                var blocked=client.GetAsync(Url+"private-config.json").GetAwaiter().GetResult();
                if(!html.Contains("bayat-mode")||blocked.StatusCode!=HttpStatusCode.NotFound)Environment.ExitCode=1;
                foreach(var asset in new[]{"platform.css","platform-i18n.js","platform.js","platform-account.js","platform-content.js","platform-map.js","platform-surveys.js","leaflet.js","leaflet.css","qrcode.js"})
                    if(!client.GetAsync(Url+asset).GetAwaiter().GetResult().IsSuccessStatusCode)Environment.ExitCode=1;
            }catch{Environment.ExitCode=1;}
            server.Stop();tray.Visible=false;return;
        }
        Open();Application.Run();server.Stop();tray.Visible=false;
    }
    private static void Open(){try{Process.Start(new ProcessStartInfo(Url+"prototype.html"){UseShellExecute=true});}catch(Exception){MessageBox.Show("Tarayıcıda "+Url+"prototype.html adresini açın.","Akıllı Bayat");}}
    private static async Task Serve(HttpListenerContext context,string root)
    {
        var response=context.Response;
        try {
            string path=context.Request.Url?.AbsolutePath??"/",name=path=="/"?"prototype.html":Uri.UnescapeDataString(path.TrimStart('/'));
            // One fixed directory; no API, write endpoints or arbitrary filesystem reads.
            var allowed=new HashSet<string>(StringComparer.Ordinal){"prototype.html","api-client.js","official-site.js","functional-flows.js","premium.js","premium.css","citizen-experience.js","citizen-experience.css","shared-connection.js","prototype-api.js","prototype-data.js","sw.js","manifest.webmanifest","icon-192.png","icon-512.png","build-info.json"};
            allowed.UnionWith(["platform.css","platform-i18n.js","platform.js","platform-account.js","platform-content.js","platform-map.js","platform-surveys.js","leaflet.css","leaflet.js","qrcode.js"]);
            if(context.Request.HttpMethod!="GET"||!allowed.Contains(name)){response.StatusCode=404;return;}
            response.ContentType=Path.GetExtension(name) switch {".html"=>"text/html; charset=utf-8",".js"=>"text/javascript; charset=utf-8",".css"=>"text/css; charset=utf-8",".png"=>"image/png",_=>"application/json; charset=utf-8"};
            response.Headers["X-Content-Type-Options"]="nosniff";
            response.Headers["Referrer-Policy"]="no-referrer";
            response.Headers["Content-Security-Policy"]="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
            byte[] data=await File.ReadAllBytesAsync(Path.Combine(root,name));response.ContentLength64=data.Length;await response.OutputStream.WriteAsync(data);
        }catch(Exception){response.StatusCode=500;}
        finally{response.Close();}
    }
}
