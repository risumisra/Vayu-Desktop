#include "vayu/vayu_analytics.h"
#include "vayu/vayu_config.h"

#include <QtCore/QDateTime>
#include <QtCore/QFile>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QSaveFile>

namespace Vayu {
namespace {

QString AnalyticsPath() {
	return VayuConfigStore::dataDirectory() + QStringLiteral("/vayu_analytics.json");
}

QJsonObject ReadRoot() {
	QFile f(AnalyticsPath());
	if (!f.exists() || !f.open(QIODevice::ReadOnly)) {
		return {};
	}
	return QJsonDocument::fromJson(f.readAll()).object();
}

void WriteRoot(const QJsonObject &root) {
	QSaveFile out(AnalyticsPath());
	if (out.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
		out.write(QJsonDocument(root).toJson(QJsonDocument::Compact));
		out.commit();
	}
}

}

void RecordOfflineActivity(const QString &chatId, bool isDeleted, bool isEdited) {
	if (chatId.isEmpty()) {
		return;
	}
	auto root = ReadRoot();
	auto row = root.value(chatId).toObject();
	const auto msgCount = static_cast<qint64>(row.value(QStringLiteral("m")).toDouble(0));
	const auto delCount = static_cast<qint64>(row.value(QStringLiteral("d")).toDouble(0));
	const auto editCount = static_cast<qint64>(row.value(QStringLiteral("e")).toDouble(0));
	row.insert(QStringLiteral("m"), static_cast<double>(msgCount + (!isDeleted && !isEdited ? 1 : 0)));
	row.insert(QStringLiteral("d"), static_cast<double>(delCount + (isDeleted ? 1 : 0)));
	row.insert(QStringLiteral("e"), static_cast<double>(editCount + (isEdited ? 1 : 0)));
	row.insert(QStringLiteral("t"), static_cast<double>(QDateTime::currentMSecsSinceEpoch()));
	root.insert(chatId, row);
	WriteRoot(root);
}

QVector<AnalyticsRow> LoadOfflineAnalytics() {
	const auto root = ReadRoot();
	QVector<AnalyticsRow> rows;
	rows.reserve(root.size());
	for (auto it = root.constBegin(); it != root.constEnd(); ++it) {
		const auto obj = it.value().toObject();
		AnalyticsRow r;
		r.chatId = it.key();
		r.messageCount = static_cast<qint64>(obj.value(QStringLiteral("m")).toDouble(0));
		r.deletedCount = static_cast<qint64>(obj.value(QStringLiteral("d")).toDouble(0));
		r.editedCount = static_cast<qint64>(obj.value(QStringLiteral("e")).toDouble(0));
		r.lastActivityMs = static_cast<qint64>(obj.value(QStringLiteral("t")).toDouble(0));
		rows.push_back(r);
	}
	return rows;
}

void ClearOfflineAnalytics() {
	QFile::remove(AnalyticsPath());
}

}
