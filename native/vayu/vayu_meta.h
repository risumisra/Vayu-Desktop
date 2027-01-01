#pragma once

#include "vayu/vayu_build_config.h"

namespace Vayu {

inline constexpr auto kDisplayName = "Vayu";
inline constexpr auto kDisplayVersion = "03.02.48";
inline constexpr auto kFooterText = "Vayu 03.02.48";
inline constexpr auto kVersionCode = 30248;
inline constexpr auto kPlatform = "windows";
inline constexpr auto kWebsiteUrl = "https://vayu.barbarik.dev";
inline constexpr auto kRepoUrl = "https://github.com/risumisra/Vayu-Desktop";
inline constexpr auto kChannelUrl = "https://t.me/vayugramofficial";
inline constexpr auto kLicenseUrl = "https://github.com/risumisra/Vayu-Desktop/blob/main/LICENSE";
inline constexpr auto kEmojiPrefix = "https://vayu.barbarik.dev/e/";
inline constexpr auto kReleasesApiUrl = "https://api.github.com/repos/risumisra/Vayu-Desktop/releases/latest";

#ifndef VAYU_STATS_ENDPOINT
#define VAYU_STATS_ENDPOINT ""
#endif

#ifndef VAYU_STATS_TOKEN
#define VAYU_STATS_TOKEN ""
#endif

#ifndef VAYU_CRASH_ENDPOINT
#define VAYU_CRASH_ENDPOINT ""
#endif

inline constexpr auto kStatsEndpoint = VAYU_STATS_ENDPOINT;
inline constexpr auto kStatsToken = VAYU_STATS_TOKEN;
inline constexpr auto kCrashEndpoint = VAYU_CRASH_ENDPOINT;

}
