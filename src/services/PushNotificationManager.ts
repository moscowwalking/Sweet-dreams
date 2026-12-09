export class PushNotificationManager {
  private serverUrl: string;
  private bellBtn: HTMLElement | null = null;
  private mobileBellBtn: HTMLElement | null = null;
  private isSubscribing: boolean = false;

  constructor(serverUrl: string = "https://sweet-dreams-f8nc.onrender.com") {
    this.serverUrl = serverUrl;
  }

  async init(): Promise<void> {
    this.bellBtn = document.getElementById("notificationBellBtn");
    this.mobileBellBtn = document.getElementById("mobileNotificationBtn");

    const onClick = () => {
      void this.subscribe();
    };

    if (this.bellBtn) {
      this.bellBtn.style.display = "flex";
      this.bellBtn.addEventListener("click", onClick);
    }

    if (this.mobileBellBtn) {
      this.mobileBellBtn.addEventListener("click", onClick);
    }
  }

  private setButtonsIcon(icon: string): void {
    if (this.bellBtn) {
      this.bellBtn.innerHTML = icon;
    }
    const mobileIcon = this.mobileBellBtn?.querySelector(".bottom-bar-icon");
    if (mobileIcon) {
      mobileIcon.textContent = icon;
    }
  }

  private async subscribe(): Promise<void> {
    if (this.isSubscribing) return;
    this.isSubscribing = true;
    this.setButtonsIcon("⏳");

    try {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        alert(
          "Push-уведомления не поддерживаются в этом режиме. На iPhone откройте сайт через иконку на экране «Домой»."
        );
        return;
      }

      if (Notification.permission === "denied") {
        alert(
          "Уведомления заблокированы в настройках браузера или телефона. Разрешите их в настройках и нажмите кнопку снова."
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

      const registration = await navigator.serviceWorker.ready;
      const existingSubscription = await registration.pushManager.getSubscription();
      if (existingSubscription) {
        await existingSubscription.unsubscribe().catch(() => {});
      }

      const keyResponse = await fetch(`${this.serverUrl}/vapid-public-key`);
      if (!keyResponse.ok) {
        throw new Error("Не удалось получить VAPID ключ с сервера");
      }

      const keyData = await keyResponse.json();
      const applicationServerKey = this.urlBase64ToUint8Array(keyData.publicKey);

      const subscription = await registration.pushManager.subscribe({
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

      this.setButtonsIcon("✅");
      alert("Уведомления успешно подключены!");
      setTimeout(() => {
        this.setButtonsIcon("🔔");
      }, 2000);
    } catch (err: any) {
      console.error("Push subscribe error:", err);
      alert("Не удалось включить уведомления: " + (err?.message || err));
    } finally {
      this.isSubscribing = false;
      this.setButtonsIcon("🔔");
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
