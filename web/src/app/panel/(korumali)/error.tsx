"use client";

/** Panel sayfası çizilirken ya da yakalanmamış bir Server Action hatasında; ayrıntı (kişisel veri taşıyabilir) gösterilmez. */
export default function PanelHata({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="panel-form" role="alert">
      <h1>Bir sorun oluştu</h1>
      <p>Sayfa yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin; sorun sürerse biraz sonra tekrar deneyin.</p>
      <button type="button" onClick={() => retry()}>Yeniden dene</button>
    </div>
  );
}
