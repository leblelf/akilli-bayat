package tr.bayat.belediye.vatandas.demo;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.*;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.util.UUID;

/** Offline prototype plus explicitly selected private-LAN citizen gateway. No JS bridge or production keys. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "appassets.androidplatform.net";
    private static final int PICK_FILE = 41;
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private Uri photo;
    private File photoFile;
    private volatile String connectedOrigin="";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.setBackgroundColor(0xfff5f7fb);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptCookie(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        WebView.setWebContentsDebuggingEnabled(false);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if(own(uri)) { WebResourceResponse response=loader.shouldInterceptRequest(uri); if(response!=null)return response; }
                if(connected(uri))return null;
                // No arbitrary remote origin, native bridge or production fallback.
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if("bayat-connect".equals(uri.getScheme())&&request.isForMainFrame()&&request.hasGesture()&&web.getUrl()!=null&&web.getUrl().startsWith("https://"+ORIGIN+"/assets/")){
                    try {String value=uri.getQueryParameter("server");Uri server=Uri.parse(value==null?"":value);if(!validServer(server))throw new Exception();
                        new AlertDialog.Builder(MainActivity.this).setTitle("Ortak demo sunucusu")
                            .setMessage(server+"\nBu yerel HTTP bağlantısı şifreli değildir. Yalnızca kurgusal sunum verisi ve demo parolası kullanın.")
                            .setNegativeButton("Vazgeç",null).setPositiveButton("Demo sunucusuna bağlan",(d,w)->{connectedOrigin=server.toString();web.loadUrl(connectedOrigin+"/connected.html");}).show();
                    }catch(Exception e){notice("Geçerli özel ağ adresini kullanın: http://192.168.x.x:4188");}
                    return true;
                }
                if(connected(uri))return false;
                if(own(uri))return false;
                if(request.isForMainFrame()&&request.hasGesture()&&("https".equals(uri.getScheme())||"tel".equals(uri.getScheme()))) {
                    new AlertDialog.Builder(MainActivity.this).setTitle("Harici uygulamada aç")
                        .setMessage("Bu bağlantı sunumun dışındadır: "+uri)
                        .setNegativeButton("Vazgeç",null).setPositiveButton("Aç",(d,w)->{
                            try { startActivity(new Intent("tel".equals(uri.getScheme())?Intent.ACTION_DIAL:Intent.ACTION_VIEW,uri)); }
                            catch(Exception e){notice("Bağlantıyı açacak uygulama bulunamadı.");}
                        }).show();
                }
                return true;
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
                if(request.isForMainFrame())notice("Sunum yüklenemedi. Uygulamayı yeniden açın.");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView v,String url,String message,JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("Tamam",(d,w)->result.confirm()).setOnCancelListener(d->result.cancel()).show();return true;
            }
            @Override public boolean onJsConfirm(WebView v,String url,String message,JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("Onayla",(d,w)->result.confirm()).setNegativeButton("Vazgeç",(d,w)->result.cancel()).setOnCancelListener(d->result.cancel()).show();return true;
            }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=callback;photo=null;
                Intent document=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                document.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","application/pdf"});
                Intent camera=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                try {
                    File folder=new File(getCacheDir(),"photos");if(!folder.exists()&&!folder.mkdirs())throw new Exception();
                    photoFile=new File(folder,"capture-"+UUID.randomUUID()+".jpg");
                    photo=FileProvider.getUriForFile(MainActivity.this,getPackageName()+".files",photoFile);
                    camera.putExtra(MediaStore.EXTRA_OUTPUT,photo).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    if(params.isCaptureEnabled()&&camera.resolveActivity(getPackageManager())!=null)startActivityForResult(camera,PICK_FILE);
                    else {Intent intent=Intent.createChooser(document,"Fotoğraf veya belge seç");if(camera.resolveActivity(getPackageManager())!=null)intent.putExtra(Intent.EXTRA_INITIAL_INTENTS,new Intent[]{camera});startActivityForResult(intent,PICK_FILE);}
                } catch(Exception e) {chooser.onReceiveValue(null);chooser=null;notice("Dosya seçici açılamadı.");}
                return true;
            }
        });
        web.setDownloadListener((url,userAgent,disposition,mime,length)->notice("Bu demo Android’de indirme yapmaz. Ekleri uygulamada görüntüleyin; PDF indirmek için bilgisayar sunumunu kullanın."));
        web.loadUrl("https://"+ORIGIN+"/assets/connection.html");
    }
    private boolean own(Uri uri){return "https".equals(uri.getScheme())&&ORIGIN.equals(uri.getHost())&&uri.getPath()!=null&&uri.getPath().startsWith("/assets/");}
    private boolean validServer(Uri uri){
        if(!"http".equals(uri.getScheme())||uri.getPort()!=4188||uri.getUserInfo()!=null||uri.getQuery()!=null||uri.getFragment()!=null||!(uri.getPath()==null||uri.getPath().isEmpty())||uri.getHost()==null)return false;
        String[] parts=uri.getHost().split("\\.");if(parts.length!=4)return false;
        try {int[] a=new int[4];for(int i=0;i<4;i++){if(!parts[i].matches("0|[1-9][0-9]{0,2}"))return false;a[i]=Integer.parseInt(parts[i]);if(a[i]>255)return false;}
            return a[0]==10||(a[0]==172&&a[1]>=16&&a[1]<=31)||(a[0]==192&&a[1]==168);
        }catch(NumberFormatException e){return false;}
    }
    private boolean connected(Uri uri){return !connectedOrigin.isEmpty()&&("http://"+uri.getHost()+":"+uri.getPort()).equals(connectedOrigin)&&"http".equals(uri.getScheme())&&uri.getUserInfo()==null;}
    private void notice(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request!=PICK_FILE||chooser==null)return;
        Uri[] values=null;
        if(result==RESULT_OK){Uri selected=data!=null?data.getData():null;if(selected!=null&&"content".equals(selected.getScheme()))values=new Uri[]{selected};else if(photo!=null&&photoFile!=null&&photoFile.length()>0)values=new Uri[]{photo};}
        chooser.onReceiveValue(values);chooser=null;
    }
    @Override public void onBackPressed(){web.evaluateJavascript("typeof window.bayatBack === 'function'",result->{if("true".equals(result))web.evaluateJavascript("window.bayatBack()",null);else web.loadUrl("https://"+ORIGIN+"/assets/connection.html");});}
    @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);web.destroy();super.onDestroy();}
}
