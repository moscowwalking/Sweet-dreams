export class PushNotificationManager {
  private serverUrl: string;
  private bellBtn: HTMLElement | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private isSubscribing: boolean = false;
  private readonly confirmedKey: string = "push_confirmed_v38";

  constructor(serverUrl: string = "https://sweet-dreams-f8nc.onrender.com") {
    this.serverUrl = serverUrl;
  }

  async init(): Promise<void> {
    this.bellBtn = document.getElementById("notificationBellBtn");
    if (!this.bellBtn) return;

    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      this.bellBtn.style.display = "none";
      return;
    }

    try {
      this.swRegistration = await navigator.serviceWorker.ready;
      const subscription = await this.swRegistration.pushManager.getSubscription();
      const isConfirmed = localStorage.getItem(this.confirmedKey) === "1";

      if (subscription && isConfirmed) {
        this.bellBtn.style.display = "none";
        void this.syncSubscription(subscription);
        return;
      }

      this.bellBtn.style.display = "flex";
      this.bellBtn.addEventListener("click", () => {
        void this.subscribe();
      });
    } catch (err) {
      console.warn("PushNotificationManager init error:", err);
    }
  }

  private async syncSubscription(subscription: PushSubscription): Promise<void> {
    try {
      await fetch(`${this.serverUrl}/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });
    } catch (err) {
      console.warn("Push subscription sync failed:", err);
    }
  }

  private async subscribe(): Promise<void> {
    if (this.isSubscribing || !this.swRegistration || !this.bellBtn) return;
    this.isSubscribing = true;

    try {
      if (Notification.permission === "denied") {
        alert(
          "Уведомления заблокированы в настройках браузера или телефона. Разрешите их в настройках сайта и нажмите кнопку снова."
        );
        return;
      }

      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();

      if (permission !== "granted") {
        alert("Разрешение на отправку уведомлений не было предоставлено.");
        return;
      }

      const existingSubscription =
        await this.swRegistration.pushManager.getSubscription();
      if (existingSubscription) {
        await existingSubscription.unsubscribe().catch(() => {});
      }

      const keyResponse = await fetch(`${this.serverUrl}/vapid-public-key`);
      if (!keyResponse.ok) {
        throw new Error("Не удалось получить VAPID ключ с сервера");
      }

      const keyData = await keyResponse.json();
      const applicationServerKey = this.urlBase64ToUint8Array(keyData.publicKey);

      const subscription = await this.swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });

      const saveResponse = await fetch(`${this.serverUrl}/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });

      if (!saveResponse.ok) {
        throw new Error("Не удалось сохранить подписку на сервере");
      }

      localStorage.setItem(this.confirmedKey, "1");

      this.bellBtn.innerHTML = "✅";
      this.bellBtn.style.background = "linear-gradient(135deg, #4caf50, #43a047)";
      this.bellBtn.style.color = "#fff";

      setTimeout(() => {
        if (!this.bellBtn) return;
        this.bellBtn.style.transition = "opacity 0.4s ease, transform 0.4s ease";
        this.bellBtn.style.opacity = "0";
        this.bellBtn.style.transform = "scale(0.3)";
        setTimeout(() => {
          if (this.bellBtn) {
            this.bellBtn.style.display = "none";
          }
        }, 400);
      }, 1000);
    } catch (err: any) {
      console.error("Push subscribe error:", err);
      alert("Не удалось включить уведомления: " + (err?.message || err));
    } finally {
      this.isSubscribing = false;
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}
