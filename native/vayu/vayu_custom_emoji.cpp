#include "vayu/vayu_custom_emoji.h"
#include "vayu/vayu_meta.h"

#include <QtCore/QRegularExpression>

namespace Vayu {
namespace {

const QRegularExpression kUrlPattern(
	QStringLiteral("^https://vayu\\.barbarik\\.dev/e/(\\d+)$"));

}

quint64 ExtractEmojiIdFromUrl(const QString &url) {
	const auto match = kUrlPattern.match(url.trimmed());
	if (!match.hasMatch()) {
		return 0;
	}
	bool ok = false;
	const auto id = match.captured(1).toULongLong(&ok);
	return (ok && id > 0) ? id : 0;
}

OutgoingEmojiTransform EncodeOutgoingCustomEmojis(
		const QVector<EmojiEntityRecord> &entities,
		bool hasRealPremium,
		bool featureEnabled) {
	OutgoingEmojiTransform result;
	result.entities.reserve(entities.size());
	if (hasRealPremium || !featureEnabled) {
		result.entities = entities;
		return result;
	}
	for (auto item : entities) {
		if (item.documentId > 0) {
			item.url = QString::fromUtf8(kEmojiPrefix)
				+ QString::number(item.documentId);
			item.documentId = 0;
			item.isLocal = false;
			result.forceNoWebpage = true;
		}
		result.entities.push_back(item);
	}
	return result;
}

QVector<EmojiEntityRecord> DecodeIncomingCustomEmojis(
		const QVector<EmojiEntityRecord> &entities,
		bool featureEnabled) {
	if (!featureEnabled) {
		return entities;
	}
	QVector<EmojiEntityRecord> result;
	result.reserve(entities.size());
	for (auto item : entities) {
		if (!item.url.isEmpty()) {
			const auto id = ExtractEmojiIdFromUrl(item.url);
			if (id > 0) {
				item.documentId = id;
				item.url.clear();
				item.isLocal = true;
			}
		}
		result.push_back(item);
	}
	return result;
}

QString EncodeBioCustomEmoji(
		const QString &fallbackEmoji,
		quint64 documentId) {
	return QStringLiteral("[%1](%2%3)")
		.arg(fallbackEmoji)
		.arg(QString::fromUtf8(kEmojiPrefix))
		.arg(documentId);
}

}
