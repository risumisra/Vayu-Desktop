#pragma once

#include <QtCore/QString>
#include <QtCore/QVector>

namespace Vayu {

struct EmojiEntityRecord {
	int offset = 0;
	int length = 0;
	quint64 documentId = 0;
	QString url;
	bool isLocal = false;
};

struct OutgoingEmojiTransform {
	QVector<EmojiEntityRecord> entities;
	bool forceNoWebpage = false;
};

[[nodiscard]] OutgoingEmojiTransform EncodeOutgoingCustomEmojis(
	const QVector<EmojiEntityRecord> &entities,
	bool hasRealPremium,
	bool featureEnabled);

[[nodiscard]] QVector<EmojiEntityRecord> DecodeIncomingCustomEmojis(
	const QVector<EmojiEntityRecord> &entities,
	bool featureEnabled);

[[nodiscard]] quint64 ExtractEmojiIdFromUrl(const QString &url);
[[nodiscard]] QString EncodeBioCustomEmoji(
	const QString &fallbackEmoji,
	quint64 documentId);

}
