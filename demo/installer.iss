#ifndef DemoSource
  #error DemoSource must point to a verified demo package
#endif
#ifndef DemoOutput
  #define DemoOutput "output"
#endif
#ifndef DemoVersion
  #define DemoVersion "2.7.4"
#endif
[Setup]
AppId={{A479A0BF-D647-4938-9C56-274430261E9B}
AppName=Akıllı Bayat Demo
AppVersion={#DemoVersion}
AppPublisher=Akıllı Bayat Geliştirme
DefaultDirName={localappdata}\Programs\AkilliBayatDemo
DefaultGroupName=Akıllı Bayat Demo
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#DemoOutput}
OutputBaseFilename=AkilliBayatDemoSetup-{#DemoVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\desktop\AkilliBayatAdmin.exe
CloseApplications=no
SetupIconFile=..\admin_desktop\Assets\app_icon.ico
[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"
[Files]
Source: "{#DemoSource}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".runtime\*,.runtime-backup-*\*"
[Icons]
Name: "{userdesktop}\Akıllı Bayat Demo"; Filename: "{app}\AkilliBayatDemo.exe"; WorkingDir: "{app}"; IconFilename: "{app}\desktop\AkilliBayatAdmin.exe"
Name: "{group}\Akıllı Bayat Demo"; Filename: "{app}\AkilliBayatDemo.exe"; WorkingDir: "{app}"; IconFilename: "{app}\desktop\AkilliBayatAdmin.exe"
#if FileExists(DemoSource + "\mobile\BayatMobilSunum.exe")
Name: "{userdesktop}\Akıllı Bayat Ortak Mobil"; Filename: "{app}\mobile\BayatMobilSunum.exe"; Parameters: "--shared"; WorkingDir: "{app}\mobile"
Name: "{group}\Ortak Mobil Sunum"; Filename: "{app}\mobile\BayatMobilSunum.exe"; Parameters: "--shared"; WorkingDir: "{app}\mobile"
#endif
Name: "{group}\Demo sunucusunu durdur"; Filename: "{app}\demo\DURDUR.cmd"; WorkingDir: "{app}"
[Run]
Filename: "{app}\AkilliBayatDemo.exe"; Description: "İzole demo uygulamasını başlat"; Flags: postinstall skipifsilent nowait
