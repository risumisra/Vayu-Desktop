#include "vayu/vayu_config.h"

#include <QtCore/QDir>
#include <QtCore/QFile>
#include <QtCore/QJsonArray>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QSaveFile>
#include <QtCore/QStandardPaths>

namespace Vayu {
namespace {

QString ConfigFilePath() {
	return VayuConfigStore::dataDirectory() + QStringLiteral("/vayu_config.json");
}

QJsonObject HashToJson(const QHash<QString, QString> &map) {
	QJsonObject obj;
	for (auto it = map.constBegin(); it != map.constEnd(); ++it) {
		obj.insert(it.key(), it.value());
	}
	return obj;
}

QHash<QString, QString> JsonToHash(const QJsonObject &obj) {
	QHash<QString, QString> map;
	for (auto it = obj.constBegin(); it != obj.constEnd(); ++it) {
		map.insert(it.key(), it.value().toString());
	}
	return map;
}

QJsonArray SetToJson(const QSet<QString> &set) {
	QJsonArray arr;
	for (const auto &v : set) {
		arr.push_back(v);
	}
	return arr;
}

QSet<QString> JsonToSet(const QJsonArray &arr) {
	QSet<QString> set;
	for (const auto &v : arr) {
		const auto s = v.toString().trimmed();
		if (!s.isEmpty()) {
			set.insert(s);
		}
	}
	return set;
}

}

QString VayuConfigStore::dataDirectory() {
	auto base = qEnvironmentVariable("APPDATA");
	if (base.isEmpty()) {
		base = QStandardPaths::writableLocation(QStandardPaths::GenericDataLocation);
	}
	const auto dir = QDir::cleanPath(base + QStringLiteral("/Vayu"));
	QDir().mkpath(dir);
	return dir;
}

VayuConfigStore &VayuConfigStore::instance() {
	static VayuConfigStore store;
	return store;
}

VayuConfigStore::VayuConfigStore() {
	load();
}

void VayuConfigStore::load() {
	QFile f(ConfigFilePath());
	if (!f.exists() || !f.open(QIODevice::ReadOnly)) {
		save();
		return;
	}
	const auto obj = QJsonDocument::fromJson(f.readAll()).object();
	if (obj.isEmpty()) {
		return;
	}
	_data.defaultThemeSeeded = obj.value(QStringLiteral("defaultThemeSeeded")).toBool(true);
	_data.themeMode = obj.value(QStringLiteral("themeMode")).toInt(2);
	_data.themeAccentPreset = obj.value(QStringLiteral("themeAccentPreset")).toInt(0);
	_data.railDisplayMode = obj.value(QStringLiteral("bottomTabDisplayMode")).toInt(0);
	_data.showContactsTab = obj.value(QStringLiteral("showContactsTab")).toBool(true);
	_data.chatLockPinMode = obj.value(QStringLiteral("chatLockPinMode")).toInt(0);
	_data.unifiedRealPinHash = obj.value(QStringLiteral("unifiedRealPinHash")).toString();
	_data.unifiedDecoyPinHash = obj.value(QStringLiteral("unifiedDecoyPinHash")).toString();
	_data.perChatRealPinHashes = JsonToHash(obj.value(QStringLiteral("perChatRealPinHashes")).toObject());
	_data.perChatDecoyPinHashes = JsonToHash(obj.value(QStringLiteral("perChatDecoyPinHashes")).toObject());
	_data.lockedChatIds = JsonToSet(obj.value(QStringLiteral("lockedChatIds")).toArray());
	_data.hiddenChatIds = JsonToSet(obj.value(QStringLiteral("hiddenChatIds")).toArray());
	_data.windowsHelloEnabled = obj.value(QStringLiteral("windowsHelloEnabled")).toBool(true);
	_data.maskLockedChatPreviews = obj.value(QStringLiteral("maskLockedChatPreviews")).toBool(false);
	_data.enableDecoyPin = obj.value(QStringLiteral("enableDecoyPin")).toBool(false);
	_data.decoyPinAction = obj.value(QStringLiteral("decoyPinAction")).toInt(0);
	_data.decoyVisibleRecentMessages = qBound(0, obj.value(QStringLiteral("decoyVisibleRecentMessages")).toInt(1), 20);
	_data.keepDecoySentMessages = obj.value(QStringLiteral("keepDecoySentMessages")).toBool(true);
	_data.autoRelockIdleMinutes = qMax(0, obj.value(QStringLiteral("autoRelockIdleMinutes")).toInt(5));
	_data.quietViewOnce = obj.value(QStringLiteral("quietViewOnce")).toBool(false);
	_data.plainFontsScope = obj.value(QStringLiteral("plainFontsScope")).toInt(0);
	_data.plainFontsNames = obj.value(QStringLiteral("plainFontsNames")).toBool(false);
	_data.plainFontsMessages = obj.value(QStringLiteral("plainFontsMessages")).toBool(false);
	_data.stripEmojisFromNames = obj.value(QStringLiteral("stripEmojisFromNames")).toBool(false);
	_data.stripExtraSpaces = obj.value(QStringLiteral("stripExtraSpaces")).toBool(false);
	_data.stripExtraSigns = obj.value(QStringLiteral("stripExtraSigns")).toBool(false);
	_data.aggressiveLookalikeFilter = obj.value(QStringLiteral("aggressiveLookalikeFilter")).toBool(false);
	_data.pulseOnlineScheduler = obj.value(QStringLiteral("pulseOnlineScheduler")).toBool(false);
	_data.pulseWindowStartHour = qBound(0, obj.value(QStringLiteral("pulseWindowStartHour")).toInt(9), 23);
	_data.pulseWindowEndHour = qBound(0, obj.value(QStringLiteral("pulseWindowEndHour")).toInt(22), 23);
	_data.pulseIntervalMinutes = qBound(5, obj.value(QStringLiteral("pulseIntervalMinutes")).toInt(30), 240);
	_data.wrongChatGuardIds = JsonToSet(obj.value(QStringLiteral("wrongChatGuardIds")).toArray());
	_data.customEmojisEnabled = obj.value(QStringLiteral("customEmojisEnabled")).toBool(true);
	_data.localEmojiStatusDocId = obj.value(QStringLiteral("localEmojiStatusDocId")).toString(QStringLiteral("0"));
	_data.anonymousUsageStats = obj.value(QStringLiteral("anonymousUsageStats")).toBool(true);
	_data.crashReportsEnabled = obj.value(QStringLiteral("crashReportsEnabled")).toBool(true);
	_data.autoCheckUpdates = obj.value(QStringLiteral("autoCheckUpdates")).toBool(true);
	const auto snoozeObj = obj.value(QStringLiteral("snoozedChats")).toObject();
	_data.snoozedChats.clear();
	for (auto it = snoozeObj.constBegin(); it != snoozeObj.constEnd(); ++it) {
		_data.snoozedChats.insert(it.key(), static_cast<qint64>(it.value().toDouble(0)));
	}
}

bool VayuConfigStore::save() const {
	QJsonObject obj;
	obj.insert(QStringLiteral("defaultThemeSeeded"), true);
	obj.insert(QStringLiteral("themeMode"), _data.themeMode);
	obj.insert(QStringLiteral("themeAccentPreset"), _data.themeAccentPreset);
	obj.insert(QStringLiteral("bottomTabDisplayMode"), _data.railDisplayMode);
	obj.insert(QStringLiteral("showContactsTab"), _data.showContactsTab);
	obj.insert(QStringLiteral("chatLockPinMode"), _data.chatLockPinMode);
	obj.insert(QStringLiteral("unifiedRealPinHash"), _data.unifiedRealPinHash);
	obj.insert(QStringLiteral("unifiedDecoyPinHash"), _data.unifiedDecoyPinHash);
	obj.insert(QStringLiteral("perChatRealPinHashes"), HashToJson(_data.perChatRealPinHashes));
	obj.insert(QStringLiteral("perChatDecoyPinHashes"), HashToJson(_data.perChatDecoyPinHashes));
	obj.insert(QStringLiteral("lockedChatIds"), SetToJson(_data.lockedChatIds));
	obj.insert(QStringLiteral("hiddenChatIds"), SetToJson(_data.hiddenChatIds));
	obj.insert(QStringLiteral("windowsHelloEnabled"), _data.windowsHelloEnabled);
	obj.insert(QStringLiteral("maskLockedChatPreviews"), _data.maskLockedChatPreviews);
	obj.insert(QStringLiteral("enableDecoyPin"), _data.enableDecoyPin);
	obj.insert(QStringLiteral("decoyPinAction"), _data.decoyPinAction);
	obj.insert(QStringLiteral("decoyVisibleRecentMessages"), _data.decoyVisibleRecentMessages);
	obj.insert(QStringLiteral("keepDecoySentMessages"), _data.keepDecoySentMessages);
	obj.insert(QStringLiteral("autoRelockIdleMinutes"), _data.autoRelockIdleMinutes);
	obj.insert(QStringLiteral("quietViewOnce"), _data.quietViewOnce);
	obj.insert(QStringLiteral("plainFontsScope"), _data.plainFontsScope);
	obj.insert(QStringLiteral("plainFontsNames"), _data.plainFontsNames);
	obj.insert(QStringLiteral("plainFontsMessages"), _data.plainFontsMessages);
	obj.insert(QStringLiteral("stripEmojisFromNames"), _data.stripEmojisFromNames);
	obj.insert(QStringLiteral("stripExtraSpaces"), _data.stripExtraSpaces);
	obj.insert(QStringLiteral("stripExtraSigns"), _data.stripExtraSigns);
	obj.insert(QStringLiteral("aggressiveLookalikeFilter"), _data.aggressiveLookalikeFilter);
	obj.insert(QStringLiteral("pulseOnlineScheduler"), _data.pulseOnlineScheduler);
	obj.insert(QStringLiteral("pulseWindowStartHour"), _data.pulseWindowStartHour);
	obj.insert(QStringLiteral("pulseWindowEndHour"), _data.pulseWindowEndHour);
	obj.insert(QStringLiteral("pulseIntervalMinutes"), _data.pulseIntervalMinutes);
	obj.insert(QStringLiteral("wrongChatGuardIds"), SetToJson(_data.wrongChatGuardIds));
	obj.insert(QStringLiteral("customEmojisEnabled"), _data.customEmojisEnabled);
	obj.insert(QStringLiteral("localEmojiStatusDocId"), _data.localEmojiStatusDocId);
	obj.insert(QStringLiteral("anonymousUsageStats"), _data.anonymousUsageStats);
	obj.insert(QStringLiteral("crashReportsEnabled"), _data.crashReportsEnabled);
	obj.insert(QStringLiteral("autoCheckUpdates"), _data.autoCheckUpdates);
	QJsonObject snoozeObj;
	for (auto it = _data.snoozedChats.constBegin(); it != _data.snoozedChats.constEnd(); ++it) {
		snoozeObj.insert(it.key(), static_cast<double>(it.value()));
	}
	obj.insert(QStringLiteral("snoozedChats"), snoozeObj);

	QSaveFile out(ConfigFilePath());
	if (!out.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
		return false;
	}
	out.write(QJsonDocument(obj).toJson(QJsonDocument::Indented));
	return out.commit();
}

}
