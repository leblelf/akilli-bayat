#define MyAppName "Akıllı Bayat Yönetim"
#define MyAppVersion "2.2.0"
#define MyAppPublisher "Çorum Bayat Belediyesi"
#define MyAppExeName "AkilliBayatAdmin.exe"
#ifdef PublicUpdate
  #define MyOutputBaseFilename "AkilliBayatAdmin-Guncelleme-" + MyAppVersion
#else
  #define MyOutputBaseFilename "AkilliBayatAdminSetup-" + MyAppVersion
#endif

[Setup]
AppId={{E19B3770-29C8-47F6-A4F8-2763517B6C7D}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\Akilli Bayat Yönetim
DefaultGroupName=Akıllı Bayat
OutputDir=output
OutputBaseFilename={#MyOutputBaseFilename}
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
UninstallDisplayIcon={app}\{#MyAppExeName}
WizardStyle=modern
SetupIconFile=..\Assets\app_icon.ico
UsePreviousAppDir=yes
UsePreviousGroup=yes
UsePreviousTasks=yes
CloseApplications=yes
RestartApplications=yes
AppMutex=AkilliBayatAdmin.SingleInstance
VersionInfoVersion={#MyAppVersion}
VersionInfoProductVersion={#MyAppVersion}
VersionInfoProductName={#MyAppName}
DisableProgramGroupPage=auto

[Files]
Source: "..\publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\backend\src\*"; DestDir: "{app}\backend\src"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\backend\node_modules\*"; DestDir: "{app}\backend\node_modules"; Excludes: ".cache\*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\backend\package.json"; DestDir: "{app}\backend"; Flags: ignoreversion
Source: "..\..\backend\package-lock.json"; DestDir: "{app}\backend"; Flags: ignoreversion
#ifndef PublicUpdate
Source: "..\..\backend\.env"; DestDir: "{app}\backend"; Flags: ignoreversion onlyifdoesntexist
#endif

[Icons]
Name: "{autoprograms}\Akıllı Bayat Yönetim"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\Akıllı Bayat Yönetim"; Filename: "{app}\{#MyAppExeName}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Akıllı Bayat Yönetim'i çalıştır"; Flags: nowait postinstall

[Code]
var
  InstalledVersion: string;
  IsUpdate: Boolean;

function InitializeSetup(): Boolean;
var
  UninstallKey: string;
begin
  Result := True;
  IsUpdate := False;
  UninstallKey :=
    'Software\Microsoft\Windows\CurrentVersion\Uninstall\' +
    '{E19B3770-29C8-47F6-A4F8-2763517B6C7D}_is1';

  if RegQueryStringValue(HKLM64, UninstallKey, 'DisplayVersion', InstalledVersion) or
     RegQueryStringValue(HKLM32, UninstallKey, 'DisplayVersion', InstalledVersion) or
     RegQueryStringValue(HKCU, UninstallKey, 'DisplayVersion', InstalledVersion) then
  begin
    IsUpdate := True;
  end;
end;

procedure InitializeWizard();
begin
  if IsUpdate then
  begin
    WizardForm.Caption := '{#MyAppName} Güncellemesi';
    WizardForm.WelcomeLabel1.Caption :=
      '{#MyAppName} güncellenecek';
    WizardForm.WelcomeLabel2.Caption :=
      'Kurulu ' + InstalledVersion + ' sürümü, {#MyAppVersion} sürümüne ' +
      'yerinde güncellenecek.' + #13#10 + #13#10 +
      'Uygulamayı kaldırmanız gerekmez. Hesap ve "Beni hatırla" ' +
      'bilgileriniz korunacaktır.';
  end;
end;
