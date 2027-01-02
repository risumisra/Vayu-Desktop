#pragma once

#include <QtCore/QByteArray>
#include <QtCore/QString>

namespace Vayu {

[[nodiscard]] QString SaveQuietViewOnceMedia(
	const QByteArray &bytes,
	const QString &filename,
	bool isVideo);

}
