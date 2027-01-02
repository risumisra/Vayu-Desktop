#include "vayu/vayu_preferences_dialog.h"
#include "vayu/vayu_analytics.h"
#include "vayu/vayu_config.h"
#include "vayu/vayu_meta.h"
#include "vayu/vayu_plain_fonts.h"
#include "vayu/vayu_security.h"
#include "vayu/vayu_telemetry.h"
#include "vayu/vayu_updater.h"

#include <QtCore/QPointer>
#include <QtCore/QUrl>
#include <QtGui/QDesktopServices>
#include <QtWidgets/QCheckBox>
#include <QtWidgets/QComboBox>
#include <QtWidgets/QDialog>
#include <QtWidgets/QFormLayout>
#include <QtWidgets/QHBoxLayout>
#include <QtWidgets/QLabel>
#include <QtWidgets/QLineEdit>
#include <QtWidgets/QMessageBox>
#include <QtWidgets/QPushButton>
#include <QtWidgets/QSpinBox>
#include <QtWidgets/QTabWidget>
#include <QtWidgets/QVBoxLayout>

namespace Vayu {
namespace {

const char kDarkStyleSheet[] =
	"QDialog { background: #000000; color: #f5f5f7; }"
	"QTabWidget::pane { border: 1px solid #19191d; border-radius: 12px; background: #0d0d10; padding: 10px; }"
	"QTabBar::tab { background: #000000; color: #8e8e93; padding: 8px 14px; border: 1px solid #19191d; border-radius: 8px; margin-right: 4px; }"
	"QTabBar::tab:selected { background: #24242a; color: #ffffff; }"
	"QLabel { color: #f5f5f7; }"
	"QCheckBox { color: #f5f5f7; spacing: 8px; }"
	"QLineEdit, QComboBox, QSpinBox { background: #141419; color: #f5f5f7; border: 1px solid #26262e; border-radius: 8px; padding: 6px 10px; }"
	"QPushButton { background: #161619; color: #f5f5f7; border: 1px solid #26262e; border-radius: 8px; padding: 7px 14px; }"
	"QPushButton:hover { background: #24242a; }"
	"QPushButton#primary { background: #ffffff; color: #000000; font-weight: 600; border: 1px solid #ffffff; }";

QCheckBox *MakeToggle(const QString &label, bool checked) {
	auto *cb = new QCheckBox(label);
	cb->setChecked(checked);
	return cb;
}

}

void ShowVayuLegalDialog(QWidget *parent) {
	QMessageBox box(parent);
	box.setStyleSheet(QString::fromLatin1(kDarkStyleSheet));
	box.setWindowTitle(QStringLiteral("Legal & Open Source Licenses"));
	box.setText(QStringLiteral("Vayu\nLicensed under GNU GPL v3.0 or later."));
	auto *gplBtn = box.addButton(QStringLiteral("GPLv3 License"), QMessageBox::ActionRole);
	auto *webBtn = box.addButton(QStringLiteral("Website"), QMessageBox::ActionRole);
	box.addButton(QStringLiteral("Close"), QMessageBox::RejectRole);
	box.exec();
	if (box.clickedButton() == gplBtn) {
		QDesktopServices::openUrl(QUrl(QString::fromUtf8(kLicenseUrl)));
	} else if (box.clickedButton() == webBtn) {
		QDesktopServices::openUrl(QUrl(QString::fromUtf8(kWebsiteUrl)));
	}
}

void ShowVayuPreferencesDialog(QWidget *parent) {
	auto &store = VayuConfigStore::instance();
	auto &cfg = store.mutableData();

	QDialog dlg(parent);
	dlg.setWindowTitle(QStringLiteral("Vayu Features & Privacy"));
	dlg.resize(680, 560);
	dlg.setStyleSheet(QString::fromLatin1(kDarkStyleSheet));

	auto *root = new QVBoxLayout(&dlg);
	auto *tabs = new QTabWidget(&dlg);
	root->addWidget(tabs);

	auto *lockPage = new QWidget();
	auto *lockForm = new QFormLayout(lockPage);
	auto *pinModeBox = new QComboBox();
	pinModeBox->addItems({ QStringLiteral("Unified PIN"), QStringLiteral("Per-Chat Separate PIN") });
	pinModeBox->setCurrentIndex(cfg.chatLockPinMode);
	auto *helloCb = MakeToggle(QStringLiteral("Windows Hello Unlock (with PIN fallback)"), cfg.windowsHelloEnabled);
	auto *maskCb = MakeToggle(QStringLiteral("Mask Locked Chat Previews"), cfg.maskLockedChatPreviews);
	auto *decoyCb = MakeToggle(QStringLiteral("Enable Decoy PIN (text & stickers only)"), cfg.enableDecoyPin);
	auto *decoyActionBox = new QComboBox();
	decoyActionBox->addItems({ QStringLiteral("Empty Decoy View"), QStringLiteral("Hide Chat from List") });
	decoyActionBox->setCurrentIndex(cfg.decoyPinAction);
	auto *decoyRecentSpin = new QSpinBox();
	decoyRecentSpin->setRange(0, 20);
	decoyRecentSpin->setValue(cfg.decoyVisibleRecentMessages);
	auto *keepDecoyCb = MakeToggle(QStringLiteral("Keep Decoy-Sent Messages Locally"), cfg.keepDecoySentMessages);
	auto *relockSpin = new QSpinBox();
	relockSpin->setRange(0, 120);
	relockSpin->setValue(cfg.autoRelockIdleMinutes);
	auto *realPinEdit = new QLineEdit();
	realPinEdit->setEchoMode(QLineEdit::Password);
	realPinEdit->setPlaceholderText(QStringLiteral("4+ digits"));
	auto *decoyPinEdit = new QLineEdit();
	decoyPinEdit->setEchoMode(QLineEdit::Password);
	decoyPinEdit->setPlaceholderText(QStringLiteral("4+ digits"));
	auto *saveRealPinBtn = new QPushButton(QStringLiteral("Set Real PIN"));
	auto *saveDecoyPinBtn = new QPushButton(QStringLiteral("Set Decoy PIN"));
	auto *testHelloBtn = new QPushButton(QStringLiteral("Test Windows Hello"));
	QObject::connect(saveRealPinBtn, &QPushButton::clicked, [&] {
		const auto pin = realPinEdit->text().trimmed();
		if (pin.size() < 4) {
			QMessageBox::warning(&dlg, QStringLiteral("PIN"), QStringLiteral("PIN must be at least 4 digits."));
			return;
		}
		if (HasPinCollision(cfg, false, {}, pin)) {
			QMessageBox::warning(&dlg, QStringLiteral("PIN"), QStringLiteral("Real PIN cannot match a Decoy PIN."));
			return;
		}
		cfg.unifiedRealPinHash = HashPin(pin);
		store.save();
		realPinEdit->clear();
		QMessageBox::information(&dlg, QStringLiteral("PIN"), QStringLiteral("Real PIN saved."));
	});
	QObject::connect(saveDecoyPinBtn, &QPushButton::clicked, [&] {
		const auto pin = decoyPinEdit->text().trimmed();
		if (pin.size() < 4) {
			QMessageBox::warning(&dlg, QStringLiteral("PIN"), QStringLiteral("PIN must be at least 4 digits."));
			return;
		}
		if (HasPinCollision(cfg, true, {}, pin)) {
			QMessageBox::warning(&dlg, QStringLiteral("PIN"), QStringLiteral("Decoy PIN cannot match a Real PIN."));
			return;
		}
		cfg.unifiedDecoyPinHash = HashPin(pin);
		cfg.enableDecoyPin = true;
		decoyCb->setChecked(true);
		store.save();
		decoyPinEdit->clear();
		QMessageBox::information(&dlg, QStringLiteral("PIN"), QStringLiteral("Decoy PIN saved."));
	});
	QObject::connect(testHelloBtn, &QPushButton::clicked, [&] {
		const auto ok = RequestWindowsHelloVerification(QStringLiteral("Verify Vayu Chat Lock"));
		QMessageBox::information(
			&dlg,
			QStringLiteral("Windows Hello"),
			ok ? QStringLiteral("Verified successfully.") : QStringLiteral("Unavailable or canceled."));
	});
	auto *realRow = new QHBoxLayout();
	realRow->addWidget(realPinEdit);
	realRow->addWidget(saveRealPinBtn);
	auto *decoyRow = new QHBoxLayout();
	decoyRow->addWidget(decoyPinEdit);
	decoyRow->addWidget(saveDecoyPinBtn);
	lockForm->addRow(QStringLiteral("PIN Mode"), pinModeBox);
	lockForm->addRow(helloCb);
	lockForm->addRow(maskCb);
	lockForm->addRow(decoyCb);
	lockForm->addRow(QStringLiteral("Decoy PIN Action"), decoyActionBox);
	lockForm->addRow(QStringLiteral("Visible Recent Messages in Decoy"), decoyRecentSpin);
	lockForm->addRow(keepDecoyCb);
	lockForm->addRow(QStringLiteral("Auto-Relock Idle (min)"), relockSpin);
	lockForm->addRow(QStringLiteral("Real PIN"), realRow);
	lockForm->addRow(QStringLiteral("Decoy PIN"), decoyRow);
	lockForm->addRow(testHelloBtn);
	tabs->addTab(lockPage, QStringLiteral("Chat Lock & Decoy"));

	auto *fontsPage = new QWidget();
	auto *fontsForm = new QFormLayout(fontsPage);
	auto *scopeBox = new QComboBox();
	scopeBox->addItems({ QStringLiteral("Everywhere"), QStringLiteral("Chat Tab Only") });
	scopeBox->setCurrentIndex(cfg.plainFontsScope);
	auto *pfNamesCb = MakeToggle(QStringLiteral("Plain Fonts in Names"), cfg.plainFontsNames);
	auto *pfMsgsCb = MakeToggle(QStringLiteral("Plain Fonts in Messages"), cfg.plainFontsMessages);
	auto *stripEmojiCb = MakeToggle(QStringLiteral("Strip Emojis from Names"), cfg.stripEmojisFromNames);
	auto *stripSpaceCb = MakeToggle(QStringLiteral("Strip Extra Spaces & Padding"), cfg.stripExtraSpaces);
	auto *stripSignsCb = MakeToggle(QStringLiteral("Strip Extra Signs & Symbols"), cfg.stripExtraSigns);
	auto *lookalikeCb = MakeToggle(QStringLiteral("Aggressive Lookalike Script Filter"), cfg.aggressiveLookalikeFilter);
	fontsForm->addRow(QStringLiteral("Normalization Scope"), scopeBox);
	fontsForm->addRow(pfNamesCb);
	fontsForm->addRow(pfMsgsCb);
	fontsForm->addRow(stripEmojiCb);
	fontsForm->addRow(stripSpaceCb);
	fontsForm->addRow(stripSignsCb);
	fontsForm->addRow(lookalikeCb);
	tabs->addTab(fontsPage, QStringLiteral("Plain Fonts"));

	auto *advPage = new QWidget();
	auto *advForm = new QFormLayout(advPage);
	auto *quietVoCb = MakeToggle(
		QStringLiteral("Quiet View-Once Saving (Pictures/Vayu or Videos/Vayu, OFF by default)"),
		cfg.quietViewOnce);
	auto *pulseCb = MakeToggle(QStringLiteral("Pulse Online Scheduler"), cfg.pulseOnlineScheduler);
	auto *pulseStartSpin = new QSpinBox();
	pulseStartSpin->setRange(0, 23);
	pulseStartSpin->setValue(cfg.pulseWindowStartHour);
	auto *pulseEndSpin = new QSpinBox();
	pulseEndSpin->setRange(0, 23);
	pulseEndSpin->setValue(cfg.pulseWindowEndHour);
	auto *pulseIntervalSpin = new QSpinBox();
	pulseIntervalSpin->setRange(5, 240);
	pulseIntervalSpin->setValue(cfg.pulseIntervalMinutes);
	auto *customEmojiCb = MakeToggle(QStringLiteral("Vayu Custom Emojis (vayu.barbarik.dev/e/)"), cfg.customEmojisEnabled);
	auto *statusIdEdit = new QLineEdit(cfg.localEmojiStatusDocId);
	auto *analyticsBtn = new QPushButton(QStringLiteral("View Offline Chat Analytics"));
	QObject::connect(analyticsBtn, &QPushButton::clicked, [&] {
		const auto rows = LoadOfflineAnalytics();
		QString summary;
		for (const auto &r : rows) {
			summary += QStringLiteral("Chat %1: %2 msgs | %3 del | %4 edit\n")
				.arg(r.chatId).arg(r.messageCount).arg(r.deletedCount).arg(r.editedCount);
		}
		if (summary.isEmpty()) {
			summary = QStringLiteral("No offline activity recorded yet.");
		}
		QMessageBox::information(&dlg, QStringLiteral("Offline Chat Analytics"), summary);
	});
	advForm->addRow(quietVoCb);
	advForm->addRow(pulseCb);
	advForm->addRow(QStringLiteral("Pulse Start Hour"), pulseStartSpin);
	advForm->addRow(QStringLiteral("Pulse End Hour"), pulseEndSpin);
	advForm->addRow(QStringLiteral("Pulse Interval (min)"), pulseIntervalSpin);
	advForm->addRow(customEmojiCb);
	advForm->addRow(QStringLiteral("Local Emoji Status ID"), statusIdEdit);
	advForm->addRow(analyticsBtn);
	tabs->addTab(advPage, QStringLiteral("Advanced & Privacy"));

	auto *infoPage = new QWidget();
	auto *infoForm = new QFormLayout(infoPage);
	auto *statsCb = MakeToggle(QStringLiteral("Anonymous Usage Stats (install ID, version, Windows platform, flags)"), cfg.anonymousUsageStats);
	auto *crashCb = MakeToggle(QStringLiteral("Crash Reports (prompts before sending technical log)"), cfg.crashReportsEnabled);
	auto *autoUpdateCb = MakeToggle(QStringLiteral("Auto-Check Updates on Startup"), cfg.autoCheckUpdates);
	auto *updateBtn = new QPushButton(QStringLiteral("Check for Updates"));
	auto *legalBtn = new QPushButton(QStringLiteral("Legal & Open Source Licenses"));
	QPointer<QDialog> safeDlg(&dlg);
	QObject::connect(updateBtn, &QPushButton::clicked, [safeDlg] {
		CheckGitHubUpdatesAsync([safeDlg](const UpdateInfo &info) {
			if (!safeDlg) {
				return;
			}
			const auto msg = info.hasUpdate
				? QStringLiteral("Update available: %1 (%2)").arg(info.latestVersion, info.releaseTag)
				: QStringLiteral("You are up to date (Vayu 03.02.48).");
			QMessageBox::information(safeDlg.data(), QStringLiteral("Vayu Updates"), msg);
		});
	});
	QObject::connect(legalBtn, &QPushButton::clicked, [&] {
		ShowVayuLegalDialog(&dlg);
	});
	auto *linksLabel = new QLabel(
		QStringLiteral("<a style='color:#e4e4e7' href='%1'>GitHub</a> &nbsp;|&nbsp; <a style='color:#e4e4e7' href='%2'>Website</a> &nbsp;|&nbsp; <a style='color:#e4e4e7' href='%3'>Channel</a>")
			.arg(QString::fromUtf8(kRepoUrl), QString::fromUtf8(kWebsiteUrl), QString::fromUtf8(kChannelUrl)));
	linksLabel->setOpenExternalLinks(true);
	infoForm->addRow(statsCb);
	infoForm->addRow(crashCb);
	infoForm->addRow(autoUpdateCb);
	infoForm->addRow(updateBtn);
	infoForm->addRow(legalBtn);
	infoForm->addRow(QStringLiteral("Links"), linksLabel);
	tabs->addTab(infoPage, QStringLiteral("Updates & Info"));

	auto *footer = new QHBoxLayout();
	footer->addWidget(new QLabel(QString::fromUtf8(kFooterText)));
	footer->addStretch(1);
	auto *saveBtn = new QPushButton(QStringLiteral("Save"));
	saveBtn->setObjectName(QStringLiteral("primary"));
	auto *closeBtn = new QPushButton(QStringLiteral("Close"));
	footer->addWidget(closeBtn);
	footer->addWidget(saveBtn);
	root->addLayout(footer);

	QObject::connect(closeBtn, &QPushButton::clicked, &dlg, &QDialog::reject);
	QObject::connect(saveBtn, &QPushButton::clicked, [&] {
		const auto prevStats = cfg.anonymousUsageStats;
		cfg.chatLockPinMode = pinModeBox->currentIndex();
		cfg.windowsHelloEnabled = helloCb->isChecked();
		cfg.maskLockedChatPreviews = maskCb->isChecked();
		cfg.enableDecoyPin = decoyCb->isChecked();
		cfg.decoyPinAction = decoyActionBox->currentIndex();
		cfg.decoyVisibleRecentMessages = decoyRecentSpin->value();
		cfg.keepDecoySentMessages = keepDecoyCb->isChecked();
		cfg.autoRelockIdleMinutes = relockSpin->value();
		cfg.plainFontsScope = scopeBox->currentIndex();
		cfg.plainFontsNames = pfNamesCb->isChecked();
		cfg.plainFontsMessages = pfMsgsCb->isChecked();
		cfg.stripEmojisFromNames = stripEmojiCb->isChecked();
		cfg.stripExtraSpaces = stripSpaceCb->isChecked();
		cfg.stripExtraSigns = stripSignsCb->isChecked();
		cfg.aggressiveLookalikeFilter = lookalikeCb->isChecked();
		cfg.quietViewOnce = quietVoCb->isChecked();
		cfg.pulseOnlineScheduler = pulseCb->isChecked();
		cfg.pulseWindowStartHour = pulseStartSpin->value();
		cfg.pulseWindowEndHour = pulseEndSpin->value();
		cfg.pulseIntervalMinutes = pulseIntervalSpin->value();
		cfg.customEmojisEnabled = customEmojiCb->isChecked();
		cfg.localEmojiStatusDocId = statusIdEdit->text().trimmed();
		cfg.anonymousUsageStats = statsCb->isChecked();
		cfg.crashReportsEnabled = crashCb->isChecked();
		cfg.autoCheckUpdates = autoUpdateCb->isChecked();
		ClearPlainFontCache();
		if (prevStats && !cfg.anonymousUsageStats) {
			ResetTelemetryInstallId();
		}
		store.save();
		dlg.accept();
	});

	dlg.exec();
}

}
