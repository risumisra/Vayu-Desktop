#include "vayu/vayu_plain_fonts.h"

#include <QtCore/QHash>
#include <QtCore/QMutex>
#include <QtCore/QMutexLocker>
#include <QtCore/QRegularExpression>

namespace Vayu {
namespace {

constexpr int kMaxCacheEntries = 1200;

QMutex gCacheMutex;
QHash<QString, QString> gCache;

const QRegularExpression kExtraSignsRe(QStringLiteral("[~`^|_*<>\\\\\\[\\]{}]+"));
const QRegularExpression kMultiSpaceRe(QStringLiteral("\\s{2,}"));

QChar MapLookalike(QChar ch) {
	switch (ch.unicode()) {
	case 0x0430: case 0x03B1: return QLatin1Char('a');
	case 0x0435: case 0x03B5: return QLatin1Char('e');
	case 0x043E: case 0x03BF: return QLatin1Char('o');
	case 0x0440: case 0x03C1: return QLatin1Char('p');
	case 0x0441: return QLatin1Char('c');
	case 0x0443: return QLatin1Char('y');
	case 0x0445: return QLatin1Char('x');
	case 0x03BA: return QLatin1Char('k');
	case 0x0410: return QLatin1Char('A');
	case 0x0412: return QLatin1Char('B');
	case 0x0415: return QLatin1Char('E');
	case 0x041A: return QLatin1Char('K');
	case 0x041C: return QLatin1Char('M');
	case 0x041D: return QLatin1Char('H');
	case 0x041E: return QLatin1Char('O');
	case 0x0420: return QLatin1Char('P');
	case 0x0421: return QLatin1Char('C');
	case 0x0422: return QLatin1Char('T');
	case 0x0425: return QLatin1Char('X');
	default: return ch;
	}
}

QString StripSymbolsAndEmojis(const QString &text) {
	QString out;
	out.reserve(text.size());
	for (const QChar ch : text) {
		const auto cat = ch.category();
		if (cat == QChar::Symbol_Other || cat == QChar::Other_Surrogate || ch.unicode() == 0xFE0F) {
			continue;
		}
		out.append(ch);
	}
	return out;
}

}

void ClearPlainFontCache() {
	QMutexLocker lock(&gCacheMutex);
	gCache.clear();
}

QString NormalizePlainFont(
		const QString &input,
		const VayuSettingsData &cfg,
		bool isName) {
	if (input.isEmpty()) {
		return input;
	}
	if (isName && !cfg.plainFontsNames) {
		return input;
	}
	if (!isName && !cfg.plainFontsMessages) {
		return input;
	}
	const auto key = QStringLiteral("%1|%2|%3|%4|%5|%6")
		.arg(isName ? 1 : 0)
		.arg(cfg.stripEmojisFromNames ? 1 : 0)
		.arg(cfg.stripExtraSpaces ? 1 : 0)
		.arg(cfg.stripExtraSigns ? 1 : 0)
		.arg(cfg.aggressiveLookalikeFilter ? 1 : 0)
		.arg(input);
	{
		QMutexLocker lock(&gCacheMutex);
		const auto it = gCache.constFind(key);
		if (it != gCache.constEnd()) {
			return it.value();
		}
	}

	auto output = input.normalized(QString::NormalizationForm_KC);
	if (cfg.aggressiveLookalikeFilter) {
		for (auto &ch : output) {
			ch = MapLookalike(ch);
		}
	}
	if (isName && cfg.stripEmojisFromNames) {
		output = StripSymbolsAndEmojis(output);
	}
	if (cfg.stripExtraSigns) {
		output.replace(kExtraSignsRe, QStringLiteral(" "));
	}
	if (cfg.stripExtraSpaces) {
		output.replace(kMultiSpaceRe, QStringLiteral(" "));
		output = output.trimmed();
	}

	{
		QMutexLocker lock(&gCacheMutex);
		if (gCache.size() >= kMaxCacheEntries) {
			gCache.clear();
		}
		gCache.insert(key, output);
	}
	return output;
}

}
