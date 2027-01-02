#pragma once

#include <QtCore/QString>
#include <QtCore/QVector>

namespace Vayu {

struct AnalyticsRow {
	QString chatId;
	qint64 messageCount = 0;
	qint64 deletedCount = 0;
	qint64 editedCount = 0;
	qint64 lastActivityMs = 0;
};

void RecordOfflineActivity(const QString &chatId, bool isDeleted, bool isEdited);
[[nodiscard]] QVector<AnalyticsRow> LoadOfflineAnalytics();
void ClearOfflineAnalytics();

}
