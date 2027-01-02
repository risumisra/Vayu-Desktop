#pragma once

#include <QtCore/QHash>
#include <QtCore/QSet>
#include <QtCore/QString>
#include <QtCore/QStringList>

namespace Vayu {

struct VayuSettingsData {
	bool defaultThemeSeeded = true;
	int themeMode = 2;
	int themeAccentPreset = 0;
	int railDisplayMode = 0;
	bool showContactsTab = true;
	int chatLockPinMode = 0;
	QString unifiedRealPinHash;
	QString unifiedDecoyPinHash;
	QHash<QString, QString> perChatRealPinHashes;
	QHash<QString, QString> perChatDecoyPinHashes;
	QSet<QString> lockedChatIds;
	QSet<QString> hiddenChatIds;
	bool windowsHelloEnabled = true;
	bool maskLockedChatPreviews = false;
	bool enableDecoyPin = false;
	int decoyPinAction = 0;
	int decoyVisibleRecentMessages = 1;
	bool keepDecoySentMessages = true;
	int autoRelockIdleMinutes = 5;
	bool quietViewOnce = false;
	int plainFontsScope = 0;
	bool plainFontsNames = false;
	bool plainFontsMessages = false;
	bool stripEmojisFromNames = false;
	bool stripExtraSpaces = false;
	bool stripExtraSigns = false;
	bool aggressiveLookalikeFilter = false;
	bool pulseOnlineScheduler = false;
	int pulseWindowStartHour = 9;
	int pulseWindowEndHour = 22;
	int pulseIntervalMinutes = 30;
	QSet<QString> wrongChatGuardIds;
	QHash<QString, qint64> snoozedChats;
	bool customEmojisEnabled = true;
	QString localEmojiStatusDocId = QStringLiteral("0");
	bool anonymousUsageStats = true;
	bool crashReportsEnabled = true;
	bool autoCheckUpdates = true;
};

class VayuConfigStore {
public:
	static VayuConfigStore &instance();
	const VayuSettingsData &data() const { return _data; }
	VayuSettingsData &mutableData() { return _data; }
	void load();
	bool save() const;
	static QString dataDirectory();

private:
	VayuConfigStore();
	VayuSettingsData _data;
};

}
