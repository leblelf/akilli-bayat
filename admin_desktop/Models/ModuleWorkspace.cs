namespace AkilliBayatAdmin.Models;

// Navigation grouping only: leaf routes, API contracts and record types stay intact.
public sealed record ModuleTab(string Key, string Label, string Description);
public sealed record ModuleWorkspace(string Key, string Section, string Label, string Icon, IReadOnlyList<ModuleTab> Tabs);

public static class ModuleWorkspaces
{
    public static IReadOnlyList<ModuleWorkspace> All { get; } = [
        new("workspace-requests", "Genel", "Talep ve Başvurular", "\uE8BD", [
            new("requests", "Vatandaş Talepleri", "Mobil uygulamadan gelen talepleri inceleyin ve sonuçlandırın."),
            new("op-application", "Danışma Başvuruları", "Danışmada alınan başvuruları ve onay süreçlerini yönetin.")]),
        new("workspace-map", "Genel", "Harita Merkezi", "\uE707", [
            new("field-map", "Saha Haritası", "Talepleri, yoğunluğu ve çalışma bölgelerini haritada görüntüleyin."),
            new("map", "Adres Haritası", "Google Maps üzerinde mahalle, sokak ve kayıtlı adresleri bulun.")]),
        new("workspace-tasks", "Genel", "Görev Merkezi", "\uE9D5", [
            new("tasks", "Talebe Bağlı Görevler", "Vatandaş taleplerine bağlı saha görevlerini takip edin."),
            new("op-task", "İş Görevleri", "Birim içi görevleri, görevlendirmeleri ve onayları yönetin.")]),
        new("workspace-inbox", "Genel", "Bildirim Merkezi", "\uE7ED", [
            new("inbox", "Gelen Kutum", "Size ulaşan bildirimleri okuyun ve ilgili kayda geçin."),
            new("notifications", "Bildirim Gönder", "Hedef kitleye bildirim oluşturun veya gönderim planlayın.")]),
        new("workspace-documents", "Evrak ve İş Akışı", "Evrak Merkezi", "\uE8B5", [
            new("op-incoming", "Gelen Evrak", "Kuruma gelen evrakları kaydedin ve ilgili birime aktarın."),
            new("op-outgoing", "Giden Evrak", "Kurumdan gönderilecek evrakları ve onaylarını takip edin.")]),
        new("workspace-animals", "Belediye Hizmetleri", "Hayvan Hizmetleri", "\uEA86", [
            new("op-animal", "Hayvan Kayıtları", "Hayvan kayıtlarını, müdahaleleri ve durumlarını yönetin."),
            new("op-veterinary", "Veteriner İşlemleri", "Veteriner hizmet kayıtlarını ve onay süreçlerini takip edin."),
            new("animals", "Vatandaş Yayınları", "Sokak hayvanlarıyla ilgili mobil uygulama içeriklerini düzenleyin.")]),
        new("workspace-agriculture", "Belediye Hizmetleri", "Tarım", "\uE2B1", [
            new("op-agriculture", "Hizmet Kayıtları", "Tarımsal hizmetleri, başvuruları ve işlemleri yönetin."),
            new("agriculture", "Vatandaş Yayınları", "Mobil uygulamada gösterilecek tarım içeriklerini düzenleyin.")]),
        new("workspace-tourism", "Belediye Hizmetleri", "Turizm", "\uE81C", [
            new("op-tourism", "Hizmet Kayıtları", "Turizm alanlarına ilişkin hizmet kayıtlarını takip edin."),
            new("tourism", "Vatandaş Yayınları", "Mobil uygulamada gösterilecek turizm içeriklerini düzenleyin.")]),
    ];

    public static ModuleWorkspace? ByKey(string key) => All.FirstOrDefault(group => group.Key == key);
    public static ModuleWorkspace? ForRoute(string key) => All.FirstOrDefault(group => group.Tabs.Any(tab => tab.Key == key));
}
