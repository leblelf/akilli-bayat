using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using AkilliBayatAdmin.Services;

internal static class Program
{
    private static async Task<int> Main(string[] args)
    {
        try
        {
            if(args.Length < 2)throw new InvalidOperationException("Mode and endpoint required.");
            var mode=args[0]; var endpoint=args[1];
            Environment.SetEnvironmentVariable("AKILLI_BAYAT_API_URL",endpoint);
            Environment.SetEnvironmentVariable("AKILLI_BAYAT_ENABLE_LOCAL_DEV","1");
            if(mode is "verify" or "verify-refresh")
            {
                using var api=new ApiClient();
                var saved=api.HasSavedSession;
                if(mode=="verify-refresh")
                    typeof(ApiClient).GetField("_accessToken",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance)!.SetValue(api,"expired-access-probe");
                var user=await api.RestoreSessionAsync();
                Console.WriteLine(JsonSerializer.Serialize(new{authenticated=true,rememberMe=saved,role=user.Role,mustChangePassword=user.MustChangePassword,refreshVerified=mode=="verify-refresh"}));
                return 0;
            }
            if(args.Length != 4)throw new InvalidOperationException("Node executable and backend path required.");
            var legacy=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AkilliBayatAdmin","session.dat");
            var plain=ProtectedData.Unprotect(await File.ReadAllBytesAsync(legacy),null,DataProtectionScope.CurrentUser);
            string refresh;
            try { var parts=Encoding.UTF8.GetString(plain).Split('\n',2); if(parts.Length!=2)throw new InvalidDataException("Legacy session format invalid.");refresh=parts[1]; }
            finally { CryptographicOperations.ZeroMemory(plain); }
            var start=new ProcessStartInfo(args[2]){WorkingDirectory=args[3],UseShellExecute=false,CreateNoWindow=true,
                RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,WindowStyle=ProcessWindowStyle.Hidden};
            start.ArgumentList.Add("src/scripts/upgrade-saved-session.js");
            if(mode=="apply"){ start.ArgumentList.Add("--apply");start.Environment["CONFIRM_LOCAL_SESSION_UPGRADE"]="yes"; }
            else if(mode!="inspect")throw new InvalidOperationException("Invalid mode.");
            using var child=Process.Start(start)??throw new InvalidOperationException("Session helper not started.");
            var output=child.StandardOutput.ReadToEndAsync();var errors=child.StandardError.ReadToEndAsync();
            await child.StandardInput.WriteAsync(JsonSerializer.Serialize(new{refreshToken=refresh}));child.StandardInput.Close();refresh="";
            await child.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(40));
            if(child.ExitCode!=0)throw new InvalidOperationException(await errors);
            using var response=JsonDocument.Parse(await output);
            if(mode=="inspect"){ Console.WriteLine(response.RootElement.GetRawText());return 0; }
            var access=response.RootElement.GetProperty("accessToken").GetString()!;
            var nextRefresh=response.RootElement.GetProperty("refreshToken").GetString()!;
            var store=new SecureTokenStore(new Uri(endpoint.TrimEnd('/')+"/").AbsoluteUri);store.Save(access,nextRefresh);
            Console.WriteLine("{\"migrated\":true,\"rememberMe\":true}");return 0;
        }
        catch(Exception error){Console.Error.WriteLine(error.Message);return 1;}
    }
}
