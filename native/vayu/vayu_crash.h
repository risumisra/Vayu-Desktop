#pragma once

#include <QtCore/QString>

namespace Vayu {

void RecordCrashSnapshot(
	const QString &exceptionClass,
	const QString &exceptionMessage,
	const QString &stackTrace);
void PromptPendingCrashReportIfAny(bool enabled);

}
