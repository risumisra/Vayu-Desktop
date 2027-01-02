#include "vayu/vayu_security.h"

#include <QtCore/QCryptographicHash>
#include <QtCore/QUuid>
#include <thread>

#ifdef Q_OS_WIN
#include <windows.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Security.Credentials.UI.h>
#endif

namespace Vayu {
namespace {

bool ConstantTimeEqual(const QByteArray &a, const QByteArray &b) {
	if (a.size() != b.size()) {
		return false;
	}
	unsigned char diff = 0;
	for (qsizetype i = 0; i < a.size(); ++i) {
		diff |= static_cast<unsigned char>(a[i] ^ b[i]);
	}
	return diff == 0;
}

}

QString HashPin(const QString &pin) {
	const auto salt = QUuid::createUuid().toString(QUuid::Id128);
	const auto payload = (salt + QLatin1Char(':') + pin).toUtf8();
	const auto digest = QCryptographicHash::hash(payload, QCryptographicHash::Sha256).toHex();
	return salt + QLatin1Char(':') + QString::fromLatin1(digest);
}

bool VerifyPinHash(const QString &pin, const QString &storedHash) {
	if (pin.isEmpty() || storedHash.isEmpty()) {
		return false;
	}
	const auto sep = storedHash.indexOf(QLatin1Char(':'));
	if (sep <= 0) {
		return false;
	}
	const auto salt = storedHash.left(sep);
	const auto expected = storedHash.mid(sep + 1).toLatin1();
	const auto actual = QCryptographicHash::hash(
		(salt + QLatin1Char(':') + pin).toUtf8(),
		QCryptographicHash::Sha256).toHex();
	return ConstantTimeEqual(actual, expected);
}

bool HasPinCollision(
		const VayuSettingsData &cfg,
		bool isDecoy,
		const QString &chatId,
		const QString &candidatePin) {
	if (isDecoy) {
		if (VerifyPinHash(candidatePin, cfg.unifiedRealPinHash)) {
			return true;
		}
		if (!chatId.isEmpty() && VerifyPinHash(candidatePin, cfg.perChatRealPinHashes.value(chatId))) {
			return true;
		}
		for (const auto &h : cfg.perChatRealPinHashes) {
			if (VerifyPinHash(candidatePin, h)) {
				return true;
			}
		}
		return false;
	}
	if (VerifyPinHash(candidatePin, cfg.unifiedDecoyPinHash)) {
		return true;
	}
	if (!chatId.isEmpty() && VerifyPinHash(candidatePin, cfg.perChatDecoyPinHashes.value(chatId))) {
		return true;
	}
	for (const auto &h : cfg.perChatDecoyPinHashes) {
		if (VerifyPinHash(candidatePin, h)) {
			return true;
		}
	}
	return false;
}

PinResult EvaluatePin(
		const VayuSettingsData &cfg,
		const QString &chatId,
		const QString &pin) {
	if (cfg.chatLockPinMode == 1) {
		const auto perReal = cfg.perChatRealPinHashes.value(chatId);
		if (!perReal.isEmpty() ? VerifyPinHash(pin, perReal) : VerifyPinHash(pin, cfg.unifiedRealPinHash)) {
			return PinResult::Real;
		}
		if (cfg.enableDecoyPin) {
			const auto perDecoy = cfg.perChatDecoyPinHashes.value(chatId);
			if (!perDecoy.isEmpty() ? VerifyPinHash(pin, perDecoy) : VerifyPinHash(pin, cfg.unifiedDecoyPinHash)) {
				return PinResult::Decoy;
			}
		}
		return PinResult::Invalid;
	}
	if (VerifyPinHash(pin, cfg.unifiedRealPinHash)) {
		return PinResult::Real;
	}
	if (cfg.enableDecoyPin && VerifyPinHash(pin, cfg.unifiedDecoyPinHash)) {
		return PinResult::Decoy;
	}
	return PinResult::Invalid;
}

bool RequestWindowsHelloVerification(const QString &prompt) {
#ifdef Q_OS_WIN
	bool verified = false;
	const auto text = prompt.toStdWString();
	std::thread worker([&verified, text] {
		try {
			winrt::init_apartment(winrt::apartment_type::multi_threaded);
			using namespace winrt::Windows::Security::Credentials::UI;
			const auto avail = UserConsentVerifier::CheckAvailabilityAsync().get();
			if (avail == UserConsentVerifierAvailability::Available) {
				const auto result = UserConsentVerifier::RequestVerificationAsync(
					winrt::hstring(text)).get();
				verified = (result == UserConsentVerificationResult::Verified);
			}
		} catch (...) {
			verified = false;
		}
		winrt::uninit_apartment();
	});
	worker.join();
	return verified;
#else
	Q_UNUSED(prompt);
	return false;
#endif
}

}
