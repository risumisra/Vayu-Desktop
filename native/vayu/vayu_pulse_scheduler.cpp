#include "vayu/vayu_pulse_scheduler.h"

#include <QtCore/QDateTime>
#include <QtCore/QTime>

namespace Vayu {
namespace {

qint64 gLastPulseMs = 0;

bool IsInsideWindow(int hour, int startHour, int endHour) {
	if (startHour == endHour) {
		return true;
	}
	if (startHour < endHour) {
		return hour >= startHour && hour < endHour;
	}
	return hour >= startHour || hour < endHour;
}

}

bool ShouldPulseOnlineNow(const VayuSettingsData &cfg) {
	if (!cfg.pulseOnlineScheduler) {
		return false;
	}
	const auto now = QDateTime::currentDateTime();
	if (!IsInsideWindow(now.time().hour(), cfg.pulseWindowStartHour, cfg.pulseWindowEndHour)) {
		return false;
	}
	const auto nowMs = now.toMSecsSinceEpoch();
	const auto intervalMs = static_cast<qint64>(qMax(5, cfg.pulseIntervalMinutes)) * 60000;
	if (nowMs - gLastPulseMs >= intervalMs) {
		gLastPulseMs = nowMs;
		return true;
	}
	return false;
}

}
