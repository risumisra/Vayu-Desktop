#pragma once

#include "vayu/vayu_config.h"

#include <QtCore/QString>

namespace Vayu {

[[nodiscard]] QString NormalizePlainFont(
	const QString &input,
	const VayuSettingsData &cfg,
	bool isName);
void ClearPlainFontCache();

}
