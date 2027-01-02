#pragma once

#include "vayu/vayu_config.h"

#include <QtCore/QString>

namespace Vayu {

enum class PinResult {
	Invalid,
	Real,
	Decoy,
};

[[nodiscard]] QString HashPin(const QString &pin);
[[nodiscard]] bool VerifyPinHash(const QString &pin, const QString &storedHash);
[[nodiscard]] bool HasPinCollision(
	const VayuSettingsData &cfg,
	bool isDecoy,
	const QString &chatId,
	const QString &candidatePin);
[[nodiscard]] PinResult EvaluatePin(
	const VayuSettingsData &cfg,
	const QString &chatId,
	const QString &pin);

[[nodiscard]] bool RequestWindowsHelloVerification(const QString &prompt);

}
