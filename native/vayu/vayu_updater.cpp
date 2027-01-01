#include "vayu/vayu_updater.h"
#include "vayu/vayu_meta.h"

#include <QtCore/QJsonArray>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QRegularExpression>
#include <QtCore/QUrl>
#include <QtNetwork/QNetworkAccessManager>
#include <QtNetwork/QNetworkReply>
#include <QtNetwork/QNetworkRequest>

namespace Vayu {
namespace {

QString ExtractSha256(const QString &text) {
	static const QRegularExpression re(QStringLiteral("\\b([a-fA-F0-9]{64})\\b"));
	const auto m = re.match(text);
	return m.hasMatch() ? m.captured(1).toLower() : QString();
}

int ExtractBuildNumber(const QString &tag) {
	const auto parts = tag.trimmed().split('-');
	return parts.size() > 1 ? parts.last().toInt() : 0;
}

}

void CheckGitHubUpdatesAsync(std::function<void(const UpdateInfo &)> onResult) {
	QNetworkRequest req(QUrl(QString::fromUtf8(kReleasesApiUrl)));
	req.setHeader(QNetworkRequest::UserAgentHeader, QStringLiteral("Vayu-Desktop-Updater"));
	req.setTransferTimeout(8000);
	auto *nam = new QNetworkAccessManager();
	auto *reply = nam->get(req);
	QObject::connect(reply, &QNetworkReply::finished, [reply, nam, onResult = std::move(onResult)] {
		UpdateInfo info;
		if (reply->error() == QNetworkReply::NoError) {
			const auto root = QJsonDocument::fromJson(reply->readAll()).object();
			info.releaseTag = root.value(QStringLiteral("tag_name")).toString();
			auto clean = info.releaseTag;
			if (clean.startsWith('v', Qt::CaseInsensitive)) {
				clean = clean.mid(1);
			}
			info.latestVersion = clean.split('-').first();
			const auto body = root.value(QStringLiteral("body")).toString();
			info.expectedSha256 = ExtractSha256(body);
			const auto assets = root.value(QStringLiteral("assets")).toArray();
			for (const auto &val : assets) {
				const auto asset = val.toObject();
				const auto name = asset.value(QStringLiteral("name")).toString();
				const auto url = asset.value(QStringLiteral("browser_download_url")).toString();
				if (name.endsWith(QStringLiteral(".exe"), Qt::CaseInsensitive)) {
					info.installerName = name;
					info.installerUrl = url;
				} else if (name.endsWith(QStringLiteral(".exe.sha256"), Qt::CaseInsensitive)) {
					info.sha256Url = url;
				}
			}
			info.hasUpdate = !info.installerUrl.isEmpty()
				&& (info.latestVersion != QString::fromUtf8(kDisplayVersion)
					|| ExtractBuildNumber(info.releaseTag) > 0);
		}
		reply->deleteLater();
		nam->deleteLater();
		if (onResult) {
			onResult(info);
		}
	});
}

}
