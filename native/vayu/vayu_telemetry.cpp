#include "vayu/vayu_telemetry.h"
#include "vayu/vayu_meta.h"

#include <QtCore/QDateTime>
#include <QtCore/QDir>
#include <QtCore/QFile>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QStandardPaths>
#include <QtCore/QUrl>
#include <QtCore/QUuid>
#include <QtNetwork/QNetworkAccessManager>
#include <QtNetwork/QNetworkReply>
#include <QtNetwork/QNetworkRequest>

namespace Vayu {
namespace {

constexpr qint64 kDailyIntervalMs = 86400000;

QString StatsStatePath() {
	const auto base = QStandardPaths::writableLocation(
		QStandardPaths::GenericDataLocation) + QStringLiteral("/Vayu");
	QDir().mkpath(base);
	return base + QStringLiteral("/vayu_stats.json");
}

QJsonObject LoadStatsState() {
	QFile f(StatsStatePath());
	if (!f.open(QIODevice::ReadOnly)) {
		return {};
	}
	return QJsonDocument::fromJson(f.readAll()).object();
}

void SaveStatsState(const QJsonObject &obj) {
	QFile f(StatsStatePath());
	if (f.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
		f.write(QJsonDocument(obj).toJson(QJsonDocument::Compact));
	}
}

}

void ResetTelemetryInstallId() {
	QJsonObject state;
	state.insert(QStringLiteral("install_id"), QString());
	state.insert(QStringLiteral("first_open_sent"), false);
	state.insert(QStringLiteral("last_daily_ping_ms"), 0);
	SaveStatsState(state);
}

void SendAnonymousStartupPing(bool enabled, const TelemetryFlags &flags) {
	const auto endpoint = QString::fromUtf8(kStatsEndpoint).trimmed();
	if (!enabled || endpoint.isEmpty()) {
		return;
	}
	auto state = LoadStatsState();
	auto installId = state.value(QStringLiteral("install_id")).toString();
	if (installId.isEmpty()) {
		installId = QUuid::createUuid().toString(QUuid::WithoutBraces);
		state.insert(QStringLiteral("install_id"), installId);
	}
	const auto nowMs = QDateTime::currentMSecsSinceEpoch();
	const auto firstOpenSent = state.value(QStringLiteral("first_open_sent")).toBool(false);
	const auto lastDaily = static_cast<qint64>(
		state.value(QStringLiteral("last_daily_ping_ms")).toDouble(0));
	QString eventName;
	if (!firstOpenSent) {
		eventName = QStringLiteral("first_open");
	} else if (nowMs - lastDaily >= kDailyIntervalMs) {
		eventName = QStringLiteral("daily_active");
	} else {
		return;
	}

	QJsonObject payload;
	payload.insert(QStringLiteral("install_id"), installId);
	payload.insert(QStringLiteral("platform"), QString::fromUtf8(kPlatform));
	payload.insert(QStringLiteral("event"), eventName);
	payload.insert(QStringLiteral("app_version"), QString::fromUtf8(kDisplayVersion));
	payload.insert(QStringLiteral("version_code"), kVersionCode);
	payload.insert(QStringLiteral("android_sdk"), 0);
	payload.insert(QStringLiteral("theme_mode"), flags.themeMode);
	payload.insert(QStringLiteral("bottom_pill_mode"), flags.railMode);
	payload.insert(QStringLiteral("chat_lock_in_use"), flags.chatLockInUse);
	payload.insert(QStringLiteral("decoy_configured"), flags.decoyConfigured);
	payload.insert(QStringLiteral("quiet_view_once"), flags.quietViewOnce);
	payload.insert(QStringLiteral("stay_offline"), flags.stayOffline);
	payload.insert(QStringLiteral("plain_fonts"), flags.plainFonts);
	payload.insert(QStringLiteral("custom_emojis"), flags.customEmojis);

	const auto url = endpoint.endsWith(QStringLiteral("/collect"))
		? endpoint
		: (endpoint.endsWith('/') ? endpoint + QStringLiteral("collect") : endpoint + QStringLiteral("/collect"));
	QNetworkRequest req(QUrl(url));
	req.setHeader(QNetworkRequest::ContentTypeHeader, QStringLiteral("application/json; charset=UTF-8"));
	req.setTransferTimeout(5000);
	const auto token = QString::fromUtf8(kStatsToken).trimmed();
	if (!token.isEmpty()) {
		req.setRawHeader("X-Vayu-Token", token.toUtf8());
	}

	auto *nam = new QNetworkAccessManager();
	auto *reply = nam->post(req, QJsonDocument(payload).toJson(QJsonDocument::Compact));
	QObject::connect(reply, &QNetworkReply::finished, [reply, nam, state, eventName, nowMs]() mutable {
		if (reply->error() == QNetworkReply::NoError) {
			if (eventName == QStringLiteral("first_open")) {
				state.insert(QStringLiteral("first_open_sent"), true);
			}
			state.insert(QStringLiteral("last_daily_ping_ms"), static_cast<double>(nowMs));
			SaveStatsState(state);
		}
		reply->deleteLater();
		nam->deleteLater();
	});
}

}
