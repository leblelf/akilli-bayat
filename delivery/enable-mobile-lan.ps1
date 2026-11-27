param([switch]$Disable)
$ErrorActionPreference='Stop'
# Run elevated only with the owner's consent. Never opens the database/admin ports.
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
if(-not ([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltinRole]::Administrator)){throw 'Bu sınırlı ağ ayarı için Windows yönetici onayı gerekli.'}
$ruleName='AkilliBayat-Citizen-Demo-LAN-4188'
if($Disable){Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule;Write-Output 'Yalnız Akıllı Bayat mobil paylaşım kuralı kaldırıldı.';exit}
$profile=Get-NetConnectionProfile | Where-Object {$_.Name -eq 'Buyruk_5G' -and $_.InterfaceAlias -eq 'Ethernet'}
if(@($profile).Count -ne 1){throw 'Onaylanan ağ bulunamadı. Başka ağın ayarları değiştirilmedi.'}
$node='C:\Program Files\nodejs\node.exe'
if(!(Test-Path -LiteralPath $node)){throw 'Yönetici uygulamasının Node.js bileşeni bulunamadı.'}
$address=Get-NetIPAddress -InterfaceIndex $profile.InterfaceIndex -AddressFamily IPv4 | Where-Object {$_.IPAddress -like '192.168.1.*'} | Select-Object -First 1
if(!$address){throw 'Onaylanan yerel ağ adresi değişmiş. İşlem durduruldu.'}
Set-NetConnectionProfile -InterfaceIndex $profile.InterfaceIndex -NetworkCategory Private
$existing=Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
if($existing){$existing | Remove-NetFirewallRule}
New-NetFirewallRule -Name $ruleName -DisplayName 'Akıllı Bayat vatandaş demo — yalnız yerel özel ağ' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4188 -LocalAddress $address.IPAddress -RemoteAddress LocalSubnet -Profile Private -Program $node -EdgeTraversalPolicy Block | Out-Null
Write-Output 'Yalnız 4188/TCP, mevcut yerel IP, LocalSubnet ve Private ağ için paylaşım kuralı etkin. 4100 ve MongoDB portları açılmadı.'
