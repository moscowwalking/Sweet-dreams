export class PushNotificationManager {
  private serverUrl: string;

  constructor(serverUrl: string = "https://sweet-dreams-f8nc.onrender.com") {
    this.serverUrl = serverUrl;
  }

  async init(): Promise<void> {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await this.syncSubscription(subscription);
      }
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
}
