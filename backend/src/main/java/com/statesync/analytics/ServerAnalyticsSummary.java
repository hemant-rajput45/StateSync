package com.statesync.analytics;

import java.time.Instant;

public record ServerAnalyticsSummary(long serverSnapshotCount, long confirmedServerSaves,
                                     Instant latestServerCaptureAt) { }
