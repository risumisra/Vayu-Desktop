#pragma once

#include <QtCore/QString>
#include <functional>

namespace Vayu {

struct UpdateInfo {
	bool hasUpdate = false;
	QString latestVersion;
	QString releaseTag;
	QString installerUrl;
	QString installerName;
	QString sha256Url;
	QString expectedSha256;
};

void CheckGitHubUpdatesAsync(std::function<void(const UpdateInfo &)> onResult);

}
