#include "vayu/vayu_crash.h"
#include "vayu/vayu_meta.h"

#include <QtCore/QDateTime>
#include <QtCore/QDir>
#include <QtCore/QFile>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QStandardPaths>
#include <QtCore/QUrl>
#include <QtNetwork/QNetworkAccessManager>
#include <QtNetwork/QNetworkReply>
#include <QtNetwork/QNetworkRequest>
#include <QtWidgets/QMessageBox>
#include <QtWidgets/QPushButton>

namespace Vayu {
namespace {

constexpr int kMaxStackChars = 16384;

QString CrashFilePath() {
	const auto base = QStandardPaths::writableLocation(
		QStandardPaths::GenericDataLocation) + QStringLiteral("/Vayu");
	QDir().mkpath(base);
	return base + QStringLiteral("/vayu_last_crash.json");
}

void PostCrashReport(const QByteArray &body) {
	const auto endpoint = QString::fromUtf8(kCrashEndpoint).trimmed();
	if (endpoint.isEmpty()) {
		return;
	}
	const auto url = endpoint.endsWith(QStringLiteral("/crash-report"))
		? endpoint
		: (endpoint.endsWith('/') ? endpoint + QStringLiteral("crash-report") : endpoint + QStringLiteral("/crash-report"));
	QNetworkRequest req(QUrl(url));
	req.setHeader(QNetworkRequest::ContentTypeHeader, QStringLiteral("application/json; charset=UTF-8"));
	req.setTransferTimeout(8000);
	const auto token = QString::fromUtf8(kStatsToken).trimmed();
	if (!token.isEmpty()) {
		req.setRawHeader("X-Vayu-Token", token.toUtf8());
	}
	auto *nam = new QNetworkAccessManager();
	auto *reply = nam->post(req, body);
	QObject::connect(reply, &QNetworkReply::finished, [reply, nam] {
		reply->deleteLater();
		nam->deleteLater();
	});
}

}

void RecordCrashSnapshot(
		const QString &exceptionClass,
		const QString &exceptionMessage,
		const QString &stackTrace) {
	QJsonObject report;
	report.insert(QStringLiteral("timestamp"), static_cast<double>(QDateTime::currentMSecsSinceEpoch()));
	report.insert(QStringLiteral("platform"), QString::fromUtf8(kPlatform));
	report.insert(QStringLiteral("app_version"), QString::fromUtf8(kDisplayVersion).left(32));
	report.insert(QStringLiteral("version_code"), kVersionCode);
	report.insert(QStringLiteral("android_sdk"), 0);
	report.insert(QStringLiteral("device_model"), QStringLiteral("Windows x64"));
	report.insert(QStringLiteral("thread_name"), QStringLiteral("main"));
	report.insert(QStringLiteral("exception_class"), exceptionClass.left(160));
	report.insert(QStringLiteral("exception_message"), exceptionMessage.left(512));
	report.insert(QStringLiteral("stack_trace"), stackTrace.left(kMaxStackChars));
	QFile f(CrashFilePath());
	if (f.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
		f.write(QJsonDocument(report).toJson(QJsonDocument::Indented));
	}
}

void PromptPendingCrashReportIfAny(bool enabled) {
	if (!enabled) {
		return;
	}
	const auto path = CrashFilePath();
	QFile f(path);
	if (!f.exists() || !f.open(QIODevice::ReadOnly)) {
		return;
	}
	const auto raw = f.readAll();
	f.close();
	const auto obj = QJsonDocument::fromJson(raw).object();
	if (obj.isEmpty()) {
		QFile::remove(path);
		return;
	}

	QMessageBox box;
	box.setWindowTitle(QStringLiteral("Vayu Closed Unexpectedly"));
	box.setText(QStringLiteral(
		"A crash was detected from your last session. Would you like to send the technical error log to the developer? No chats or personal account data are included."));
	auto *sendBtn = box.addButton(QStringLiteral("Send Report"), QMessageBox::AcceptRole);
	auto *viewBtn = box.addButton(QStringLiteral("View Log"), QMessageBox::ActionRole);
	box.addButton(QStringLiteral("Dismiss"), QMessageBox::RejectRole);
	box.setDetailedText(QString::fromUtf8(raw));
	QObject::connect(viewBtn, &QPushButton::clicked, [&box] {
		box.setDetailedText(box.detailedText());
	});
	box.exec();
	QFile::remove(path);
	if (box.clickedButton() == sendBtn) {
		PostCrashReport(raw);
	}
}

}
