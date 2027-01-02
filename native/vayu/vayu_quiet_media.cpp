#include "vayu/vayu_quiet_media.h"

#include <QtCore/QDateTime>
#include <QtCore/QDir>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>
#include <QtCore/QStandardPaths>

namespace Vayu {
namespace {

QString SanitizeFilename(const QString &raw, bool isVideo) {
	QString clean;
	clean.reserve(raw.size());
	for (const QChar ch : raw) {
		if (ch.isLetterOrNumber() || ch == '.' || ch == '_' || ch == '-') {
			clean.append(ch);
		}
	}
	if (clean.isEmpty() || clean.startsWith('.')) {
		const auto ts = QDateTime::currentDateTimeUtc().toString(QStringLiteral("yyyyMMdd_HHmmss_zzz"));
		return QStringLiteral("vayu_viewonce_%1.%2").arg(ts, isVideo ? QStringLiteral("mp4") : QStringLiteral("png"));
	}
	return clean;
}

}

QString SaveQuietViewOnceMedia(
		const QByteArray &bytes,
		const QString &filename,
		bool isVideo) {
	if (bytes.isEmpty()) {
		return {};
	}
	const auto loc = isVideo ? QStandardPaths::MoviesLocation : QStandardPaths::PicturesLocation;
	const auto dir = QDir::cleanPath(QStandardPaths::writableLocation(loc) + QStringLiteral("/Vayu"));
	QDir().mkpath(dir);

	const auto safeName = SanitizeFilename(filename, isVideo);
	auto targetPath = dir + QLatin1Char('/') + safeName;
	if (QFileInfo::exists(targetPath)) {
		const QFileInfo fi(targetPath);
		const auto ts = QDateTime::currentDateTimeUtc().toString(QStringLiteral("yyyyMMdd_HHmmss_zzz"));
		targetPath = QStringLiteral("%1/%2_%3.%4").arg(dir, fi.completeBaseName(), ts, fi.suffix());
	}

	QFile f(targetPath);
	if (!f.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
		return {};
	}
	f.write(bytes);
	f.close();
	return targetPath;
}

}
