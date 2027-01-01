#pragma once

namespace Vayu {

struct TelemetryFlags {
	int themeMode = 2;
	int railMode = 0;
	bool chatLockInUse = false;
	bool decoyConfigured = false;
	bool quietViewOnce = false;
	bool stayOffline = false;
	bool plainFonts = false;
	bool customEmojis = true;
};

void SendAnonymousStartupPing(bool enabled, const TelemetryFlags &flags);
void ResetTelemetryInstallId();

}
